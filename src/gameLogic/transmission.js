/**
 * ROUTE ENGINE & TRANSMISSION SIMULATOR
 * Supports Branching Deduction (min_hops_exit) and Classic N-1 Challenge (n_minus_1),
 * traitor signature mutations, safe-tracking, and dynamic link bridging.
 */
import { applyTrait } from './traits.js';
import { corruptSentence } from './message.js';
import { getActiveVillagers, getVillagerById, isValidRoute } from './villagers.js';
import { isVillain } from './villain.js';

export const TRANSMISSION_MODES = {
  MIN_HOPS_EXIT: 'min_hops_exit',
  N_MINUS_1: 'n_minus_1'
};

export function traceLongestChainFrom(villagers, startId) {
  if (typeof startId !== 'string') return [];
  const byId = new Map(villagers.map(v => [v.id, v]));
  const start = byId.get(startId);
  if (!start || start.isEliminated) return [];

  const chain = [startId];
  const seen = new Set(chain);

  while (true) {
    const cur = byId.get(chain[chain.length - 1]);
    const nextId = cur?.suggests?.find(id => {
      const cand = byId.get(id);
      return cand && !cand.isEliminated && !seen.has(id);
    });
    if (!nextId) break;
    seen.add(nextId);
    chain.push(nextId);
  }
  return chain;
}

export function getRequiredHopCount(villagers) {
  const active = getActiveVillagers(villagers);
  const n = active.length;
  if (n <= 1) return n;

  const target = n - 1;
  let maxChain = 0;
  for (const v of active) {
    const len = traceLongestChainFrom(villagers, v.id).length;
    if (len >= target) return target;
    if (len > maxChain) maxChain = len;
  }
  return maxChain;
}

export function getEffectiveMinHops(villagers, gateways = {}) {
  const activeCount = getActiveVillagers(villagers).length;
  if (activeCount <= 1) return activeCount;
  const requested = Number.isInteger(gateways?.minHops) ? gateways.minHops : 2;
  return Math.min(activeCount, Math.max(2, requested));
}

export function extendRouteToExit(villagers, currentRoute, receiverAcceptsFrom = [], minHops = 2) {
  if (!Array.isArray(currentRoute) || currentRoute.length === 0) return null;
  if (!isValidRoute(villagers, currentRoute)) return null;

  const byId = new Map(villagers.map(v => [v.id, v]));
  const exits = new Set(receiverAcceptsFrom);
  const activeCount = getActiveVillagers(villagers).length;
  const effectiveMin = activeCount >= 2 ? Math.min(activeCount, Math.max(2, minHops)) : 1;

  const queue = [{ path: [...currentRoute], seen: new Set(currentRoute) }];
  let expanded = 0;
  let foundRoute = null;

  while (queue.length > 0 && expanded < 600) {
    const { path, seen } = queue.shift();
    expanded += 1;
    const lastId = path[path.length - 1];

    if (path.length >= effectiveMin && exits.has(lastId)) {
      foundRoute = path;
      break;
    }

    const current = byId.get(lastId);
    if (!current) continue;

    for (const nextId of current.suggests || []) {
      const cand = byId.get(nextId);
      if (!cand || cand.isEliminated || seen.has(nextId)) continue;
      const nextSeen = new Set(seen);
      nextSeen.add(nextId);
      queue.push({ path: [...path, nextId], seen: nextSeen });
    }
  }

  if (!foundRoute) return null;

  const routeSet = new Set(foundRoute);
  const skippedVillagers = getActiveVillagers(villagers).filter(v => !routeSet.has(v.id));
  return { route: foundRoute, skippedVillagers };
}

export function buildRouteFromStarter(villagers, startId, options = {}) {
  const routeMode = options.routeMode || TRANSMISSION_MODES.MIN_HOPS_EXIT;

  if (routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT) {
    return extendRouteToExit(
      villagers,
      [startId],
      options.receiverAcceptsFrom || [],
      getEffectiveMinHops(villagers, options)
    );
  }

  const required = getRequiredHopCount(villagers);
  if (required === 0) return null;

  const chain = traceLongestChainFrom(villagers, startId);
  if (chain.length < required) return null;

  const route = chain.slice(0, required);
  const routeSet = new Set(route);
  const skippedVillagers = getActiveVillagers(villagers).filter(v => !routeSet.has(v.id));
  return { route, skippedVillagers };
}

export function getValidStarterIds(villagers, options = {}) {
  const active = getActiveVillagers(villagers);
  if (active.length === 0) return [];
  return active.filter(v => buildRouteFromStarter(villagers, v.id, options) !== null).map(v => v.id);
}

export function validateTransmissionRoute(villagers, route, gateways = {}) {
  if (!Array.isArray(route) || route.length === 0) {
    return { valid: false, reason: 'Select at least 1 villager along the road to begin.' };
  }

  const routeMode = gateways.routeMode || TRANSMISSION_MODES.MIN_HOPS_EXIT;

  if (routeMode === TRANSMISSION_MODES.MIN_HOPS_EXIT) {
    const minAllowed = getEffectiveMinHops(villagers, gateways);
    if (route.length < minAllowed) {
      return {
        valid: false,
        reason: `Route needs at least ${minAllowed} villagers before reaching a Green Exit.`
      };
    }

    if (
      Array.isArray(gateways.receiverAcceptsFrom) &&
      !gateways.receiverAcceptsFrom.includes(route[route.length - 1])
    ) {
      return {
        valid: false,
        reason: 'Last villager on the route must be a glowing Green Exit.'
      };
    }
  } else {
    const requiredHops = Number.isInteger(gateways.requiredHops)
      ? gateways.requiredHops
      : getRequiredHopCount(villagers);
    const minAllowed = Math.max(1, requiredHops);

    if (route.length < minAllowed) {
      return {
        valid: false,
        reason: `Classic N−1 needs ${minAllowed} villagers (skipping 1 suspect).`
      };
    }
  }

  if (!isValidRoute(villagers, route)) {
    return {
      valid: false,
      reason: 'Follow valid suggestion links without repeating villagers.'
    };
  }

  return { valid: true, reason: null };
}

export function transmitMessage(villagers, route, message, villainId, gateways = {}) {
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    throw new TypeError('Message cannot be empty.');
  }

  const check = validateTransmissionRoute(villagers, route, gateways);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  villagers.forEach(v => v.resetMemory());

  let runningText = cleanMsg;
  let hitVillain = false;
  const transmissionLogs = [];

  for (let i = 0; i < route.length; i++) {
    const cur = getVillagerById(villagers, route[i]);
    const prevId = i === 0 ? 'DISPATCHER' : route[i - 1];
    const nextId = i === route.length - 1 ? 'RECEIVER' : route[i + 1];

    cur.receiveMessage(prevId, runningText, i + 1);

    let forwardedText = runningText;
    let stepCorrupted = false;

    if (villainId && isVillain(villainId, cur.id) && !cur.isEliminated) {
      hitVillain = true;
      forwardedText = applyTrait(runningText, cur.trait?.id || 'whisperer');
      if (forwardedText === runningText) {
        const fallback = corruptSentence(runningText);
        forwardedText = fallback !== runningText ? fallback : `${runningText} [altered]`;
      }
      stepCorrupted = forwardedText !== runningText;
    }

    cur.forwardMessage(nextId, forwardedText, i + 1);
    transmissionLogs.push({
      step: i + 1,
      fromId: prevId,
      villagerId: cur.id,
      villagerName: cur.name,
      toId: nextId,
      receivedText: runningText,
      forwardedText,
      corruptedByStep: stepCorrupted
    });

    runningText = forwardedText;
  }

  const routeSet = new Set(route);
  const skippedVillagerIds = getActiveVillagers(villagers)
    .filter(v => !routeSet.has(v.id))
    .map(v => v.id);

  return {
    originalMessage: cleanMsg,
    arrivedMessage: runningText,
    corrupted: runningText !== cleanMsg,
    hitVillain,
    route: [...route],
    skippedVillagerIds,
    transmissionLogs
  };
}

export function bridgeVillagerConnections(villagers, eliminatedId) {
  const byId = new Map(villagers.map(v => [v.id, v]));
  const eliminated = byId.get(eliminatedId);
  if (!eliminated) return villagers;

  let successorId = null;
  let cursor = eliminated;
  const seen = new Set([eliminatedId]);

  while (cursor) {
    const nextId = cursor.suggests?.find(id => !seen.has(id));
    if (!nextId) break;
    seen.add(nextId);
    const cand = byId.get(nextId);
    if (!cand) break;
    if (!cand.isEliminated) {
      successorId = cand.id;
      break;
    }
    cursor = cand;
  }

  villagers.forEach(v => {
    if (v.isEliminated || !v.suggests.includes(eliminatedId)) return;
    const updated = v.suggests
      .map(id => (id === eliminatedId ? successorId : id))
      .filter(id => id && id !== v.id);
    v.suggests = [...new Set(updated)];
  });

  return villagers;
}
