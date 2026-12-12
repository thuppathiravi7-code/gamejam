/**
 * TRANSMISSION ENGINE & NETWORK TOPOLOGY MANAGER
 * Handles network graph creation, transmission execution, cycle prevention,
 * and transmission log generation.
 */

import { corruptSentence } from './message.js';

export const TRANSMISSION_MODES = {
  ONE_TO_ONE: 'one_to_one',
  ONE_TO_MANY: 'one_to_many',
  NETWORK: 'network'
};

export class CommunicationNetwork {
  constructor(mode = TRANSMISSION_MODES.ONE_TO_ONE) {
    this.mode = mode;
    this.adjacencyList = new Map(); // villagerId -> array of receiverVillagerIds
    this.edges = []; // Array of { from, to }
  }

  /**
   * Generates graph network topology based on villagers list and mode
   */
  buildTopology(villagers, mode = TRANSMISSION_MODES.ONE_TO_ONE) {
    this.mode = mode;
    this.adjacencyList.clear();
    this.edges = [];

    const ids = villagers.map(v => v.id);
    ids.forEach(id => this.adjacencyList.set(id, []));

    if (mode === TRANSMISSION_MODES.ONE_TO_ONE) {
      // Linear sequence: V01 -> V02 -> V03 -> ...
      for (let i = 0; i < ids.length - 1; i++) {
        this.addEdge(ids[i], ids[i + 1]);
      }
    } else if (mode === TRANSMISSION_MODES.ONE_TO_MANY) {
      // Tree topology (binary/ternary branch)
      for (let i = 0; i < ids.length; i++) {
        const leftChild = 2 * i + 1;
        const rightChild = 2 * i + 2;

        if (leftChild < ids.length) {
          this.addEdge(ids[i], ids[leftChild]);
        }
        if (rightChild < ids.length) {
          this.addEdge(ids[i], ids[rightChild]);
        }
      }
    } else if (mode === TRANSMISSION_MODES.NETWORK) {
      // Network graph: Linear backbone + additional strategic forward & cross links
      for (let i = 0; i < ids.length - 1; i++) {
        this.addEdge(ids[i], ids[i + 1]);
      }
      // Add cross edges while avoiding direct cycles
      for (let i = 0; i < ids.length - 2; i++) {
        if (Math.random() > 0.4) {
          const skipTarget = i + 2 + Math.floor(Math.random() * Math.min(2, ids.length - i - 2));
          if (skipTarget < ids.length) {
            this.addEdge(ids[i], ids[skipTarget]);
          }
        }
      }
    }
    return this.edges;
  }

  /**
   * Adds directed communication edge between villagers
   */
  addEdge(fromId, toId) {
    if (fromId === toId) return; // Prevent self-loop
    const receivers = this.adjacencyList.get(fromId) || [];
    if (!receivers.includes(toId)) {
      receivers.push(toId);
      this.adjacencyList.set(fromId, receivers);
      this.edges.push({ from: fromId, to: toId });
    }
  }

  /**
   * Execute message transmission through the built network
   * @param {Array} villagers List of Villager objects
   * @param {Object} messageTemplate Message template from message pool
   * @param {string} startVillagerId ID of initial villager
   */
  simulateTransmission(villagers, messageTemplate, startVillagerId = 'V01') {
    const villagerMap = new Map(villagers.map(v => [v.id, v]));
    const transmissionLogs = [];
    const visitedNodes = new Set();
    const queue = [];

    // Reset memory for all villagers
    villagers.forEach(v => v.resetMemory());

    const startVillager = villagerMap.get(startVillagerId) || villagers[0];
    const originalText = messageTemplate.original;

    // Start node setup: receives original text
    startVillager.receiveMessage('SYSTEM', originalText, 0);
    visitedNodes.add(startVillager.id);

    queue.push({
      sender: startVillager,
      messageText: originalText,
      step: 0
    });

    let currentStep = 1;

    while (queue.length > 0) {
      const { sender, messageText, step } = queue.shift();

      // Determine sender's outgoing message text
      let outgoingText = messageText;

      // DELIBERATE CORRUPTION RULE:
      // Only the Villain alters the sentence when forwarding!
      let stepCorrupted = false;
      if (sender.isVillain) {
        outgoingText = corruptSentence(messageText, messageTemplate);
        stepCorrupted = (outgoingText !== messageText);
      }

      // Find receivers from graph
      const receiverIds = this.adjacencyList.get(sender.id) || [];

      for (const receiverId of receiverIds) {
        // Cycle Prevention: Ensure receiver hasn't already processed a message in this flow
        if (!visitedNodes.has(receiverId)) {
          visitedNodes.add(receiverId);

          const receiver = villagerMap.get(receiverId);
          if (receiver) {
            sender.forwardMessage(receiver.id, outgoingText, currentStep);
            receiver.receiveMessage(sender.id, outgoingText, currentStep);

            transmissionLogs.push({
              step: currentStep,
              senderId: sender.id,
              senderName: sender.name,
              receiverId: receiver.id,
              receiverName: receiver.name,
              sentText: messageText,
              forwardedText: outgoingText,
              isVillainSender: sender.isVillain,
              isCorruptedAtThisStep: stepCorrupted
            });

            queue.push({
              sender: receiver,
              messageText: outgoingText,
              step: currentStep
            });

            currentStep++;
          }
        }
      }
    }

    return {
      originalMessage: originalText,
      transmissionLogs,
      villagerMap
    };
  }
}
