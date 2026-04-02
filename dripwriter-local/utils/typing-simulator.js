/**
 * DripWriter Local - Typing Simulator
 * 
 * Core typing simulation module that handles:
 * - Character-by-character typing with realistic delays
 * - Humanization (typing variation, pauses, typos)
 * - Progress tracking and callbacks
 * - Reliable keyboard event dispatching for Google Docs
 * 
 * This module is designed to be as undetectable as possible by simulating
 * natural human typing patterns.
 */

class TypingSimulator {
  constructor() {
    // Default configuration
    this.config = {
      humanizationLevel: 1, // 0=low, 1=medium, 2=high
      baseDelay: 100, // Base delay between keystrokes in ms
      onProgress: null, // Callback for progress updates
      onComplete: null, // Callback when typing is complete
      shouldStop: () => false // Function to check if typing should stop
    };
    
    // Typing state
    this.currentIndex = 0;
    this.isTyping = false;
    this.currentTimeout = null;
    
    // Humanization parameters based on level
    this.humanizationParams = {
      0: { // Low
        speedVariation: 0.1, // 10% variation
        pauseChance: 0.02, // 2% chance of pause
        pauseDuration: [500, 2000], // Pause duration range in ms
        typoChance: 0.001, // 0.1% chance of typo
        thinkingPauseChance: 0.05, // 5% chance at sentence ends
        thinkingPauseDuration: [2000, 8000]
      },
      1: { // Medium
        speedVariation: 0.3, // 30% variation
        pauseChance: 0.05, // 5% chance of pause
        pauseDuration: [500, 3000],
        typoChance: 0.005, // 0.5% chance of typo
        thinkingPauseChance: 0.1, // 10% chance at sentence ends
        thinkingPauseDuration: [3000, 15000]
      },
      2: { // High
        speedVariation: 0.5, // 50% variation
        pauseChance: 0.08, // 8% chance of pause
        pauseDuration: [1000, 5000],
        typoChance: 0.01, // 1% chance of typo
        thinkingPauseChance: 0.2, // 20% chance at sentence ends
        thinkingPauseDuration: [5000, 30000]
      }
    };
    
    // Common typo mappings (character -> possible wrong characters)
    this.typoMap = {
      'a': ['s', 'q', 'z'],
      'b': ['v', 'n', 'g'],
      'c': ['x', 'v', 'd'],
      'd': ['s', 'f', 'c', 'e'],
      'e': ['w', 'r', 'd', 's'],
      'f': ['d', 'g', 'r', 'e'],
      'g': ['f', 'h', 't', 'r'],
      'h': ['g', 'j', 'y', 't'],
      'i': ['u', 'o', 'k', 'j'],
      'j': ['h', 'k', 'u', 'y'],
      'k': ['j', 'l', 'i', 'u'],
      'l': ['k', 'o', 'p'],
      'm': ['n', 'j', 'k'],
      'n': ['b', 'm', 'j', 'h'],
      'o': ['i', 'p', 'l', 'k'],
      'p': ['o', 'l'],
      'q': ['w', 'a', 'tab'],
      'r': ['e', 't', 'f', 'd'],
      's': ['a', 'd', 'w', 'q'],
      't': ['r', 'y', 'e', 'w'],
      'u': ['y', 'i', 'h', 'j'],
      'v': ['c', 'b', 'f', 'g'],
      'w': ['q', 'e', 'a', 's'],
      'x': ['z', 'c', 's', 'd'],
      'y': ['t', 'u', 'g', 'h'],
      'z': ['a', 'x', 's'],
      ' ': [' ', ' '], // Space can have extra spaces
      '.': [',', '>', ';'],
      ',': ['.', '<', 'm'],
      '!': ['@', '#', '$'],
      '?': ['/', '.', '>']
    };
  }
  
  /**
   * Configure the typing simulator
   */
  configure(options) {
    this.config = { ...this.config, ...options };
  }
  
  /**
   * Type text into an element character by character
   */
  async typeText(element, text, startIndex = 0) {
    this.isTyping = true;
    this.currentIndex = startIndex;
    
    const params = this.humanizationParams[this.config.humanizationLevel];
    
    console.log('[TypingSimulator] Starting to type', text.length, 'characters');
    
    // Process text character by character
    await this.typeNextCharacter(element, text, 0, params);
  }
  
  /**
   * Type the next character (recursive)
   */
  async typeNextCharacter(element, text, charIndex, params) {
    // Check if we should stop
    if (this.config.shouldStop()) {
      console.log('[TypingSimulator] Stopping as requested');
      return;
    }
    
    // Check if we're done
    if (charIndex >= text.length) {
      this.isTyping = false;
      console.log('[TypingSimulator] Typing complete');
      
      if (this.config.onComplete) {
        this.config.onComplete();
      }
      return;
    }
    
    const char = text[charIndex];
    const globalIndex = this.currentIndex + charIndex;
    
    // Check for thinking pauses at sentence/paragraph boundaries
    if (this.shouldThinkingPause(char, text, charIndex, params)) {
      const pauseDuration = this.randomRange(params.thinkingPauseDuration[0], params.thinkingPauseDuration[1]);
      console.log('[TypingSimulator] Thinking pause:', pauseDuration, 'ms');
      await this.sleep(pauseDuration);
      
      // Re-check stop condition after pause
      if (this.config.shouldStop()) {
        return;
      }
    }
    
    // Check for random pauses
    if (Math.random() < params.pauseChance) {
      const pauseDuration = this.randomRange(params.pauseDuration[0], params.pauseDuration[1]);
      console.log('[TypingSimulator] Random pause:', pauseDuration, 'ms');
      await this.sleep(pauseDuration);
      
      // Re-check stop condition after pause
      if (this.config.shouldStop()) {
        return;
      }
    }
    
    // Check for typos (only for letters and common characters)
    if (Math.random() < params.typoChance && this.typoMap[char.toLowerCase()]) {
      await this.simulateTypo(element, char, params);
    }
    
    // Type the character
    await this.typeCharacter(element, char, params);
    
    // Update progress
    if (this.config.onProgress) {
      this.config.onProgress(charIndex + 1);
    }
    
    // Calculate delay for next character
    const delay = this.calculateDelay(params);
    
    // Schedule next character
    this.currentTimeout = setTimeout(() => {
      this.typeNextCharacter(element, text, charIndex + 1, params);
    }, delay);
  }
  
  /**
   * Type a single character with realistic keyboard events
   */
  async typeCharacter(element, char, params) {
    // Get the key code for the character
    const keyCode = char.charCodeAt(0);
    const key = this.getKeyFromChar(char);
    
    // Dispatch keyboard events in the correct order
    // This is critical for Google Docs to recognize the input
    
    // 1. keydown event
    this.dispatchEvent(element, 'keydown', {
      key: key,
      code: 'Key' + key.toUpperCase(),
      keyCode: keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });
    
    // Small delay between keydown and keypress
    await this.sleep(this.randomRange(5, 15));
    
    // 2. keypress event (for character input)
    if (char.trim()) { // Only for non-whitespace
      this.dispatchEvent(element, 'keypress', {
        key: key,
        code: 'Key' + key.toUpperCase(),
        keyCode: keyCode,
        which: keyCode,
        charCode: keyCode,
        bubbles: true,
        cancelable: true
      });
    }
    
    // Small delay before input event
    await this.sleep(this.randomRange(5, 20));
    
    // 3. input event (this is what actually inserts the character)
    this.dispatchEvent(element, 'input', {
      inputType: 'insertText',
      data: char,
      bubbles: true,
      cancelable: true
    });
    
    // Also try to directly insert the character if the element is contenteditable
    if (element.isContentEditable || element.getAttribute('contenteditable') === 'true') {
      this.insertCharacterDirectly(element, char);
    }
    
    // Small delay before keyup
    await this.sleep(this.randomRange(10, 30));
    
    // 4. keyup event
    this.dispatchEvent(element, 'keyup', {
      key: key,
      code: 'Key' + key.toUpperCase(),
      keyCode: keyCode,
      which: keyCode,
      bubbles: true,
      cancelable: true
    });
  }
  
  /**
   * Simulate a typo: type wrong character, pause, backspace, re-type correctly
   */
  async simulateTypo(element, correctChar, params) {
    const wrongChars = this.typoMap[correctChar.toLowerCase()] || [correctChar];
    const wrongChar = wrongChars[Math.floor(Math.random() * wrongChars.length)];
    
    console.log('[TypingSimulator] Typo: typed', wrongChar, 'instead of', correctChar);
    
    // Type the wrong character
    await this.typeCharacter(element, wrongChar, params);
    
    // Pause (realization of mistake)
    await this.sleep(this.randomRange(200, 600));
    
    // Backspace
    await this.typeBackspace(element, params);
    
    // Another small pause
    await this.sleep(this.randomRange(100, 300));
    
    // Type the correct character
    await this.typeCharacter(element, correctChar, params);
  }
  
  /**
   * Type a backspace character
   */
  async typeBackspace(element, params) {
    this.dispatchEvent(element, 'keydown', {
      key: 'Backspace',
      code: 'Backspace',
      keyCode: 8,
      which: 8,
      bubbles: true,
      cancelable: true
    });
    
    await this.sleep(this.randomRange(10, 30));
    
    this.dispatchEvent(element, 'input', {
      inputType: 'deleteContentBackward',
      data: null,
      bubbles: true,
      cancelable: true
    });
    
    // Also try direct deletion
    this.deleteCharacterDirectly(element);
    
    await this.sleep(this.randomRange(10, 30));
    
    this.dispatchEvent(element, 'keyup', {
      key: 'Backspace',
      code: 'Backspace',
      keyCode: 8,
      which: 8,
      bubbles: true,
      cancelable: true
    });
  }
  
  /**
   * Insert a character directly into a contenteditable element
   */
  insertCharacterDirectly(element, char) {
    try {
      // Use document.execCommand for better compatibility
      document.execCommand('insertText', false, char);
    } catch (e) {
      // Fallback: try to insert at cursor position
      try {
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.deleteContents();
          range.insertNode(document.createTextNode(char));
          range.collapse(false); // Move cursor to end
        }
      } catch (e2) {
        // Ignore errors, the event dispatching should handle it
      }
    }
  }
  
  /**
   * Delete a character directly from a contenteditable element
   */
  deleteCharacterDirectly(element) {
    try {
      document.execCommand('delete', false);
    } catch (e) {
      // Fallback: try to delete at cursor position
      try {
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          if (range.startOffset > 0) {
            range.setStart(range.startContainer, range.startOffset - 1);
            range.deleteContents();
          }
        }
      } catch (e2) {
        // Ignore errors
      }
    }
  }
  
  /**
   * Dispatch a keyboard/mouse event on an element
   */
  dispatchEvent(element, eventType, options = {}) {
    let event;
    
    if (eventType === 'input') {
      event = new InputEvent(eventType, {
        bubbles: options.bubbles !== false,
        cancelable: options.cancelable !== false,
        inputType: options.inputType || 'insertText',
        data: options.data || null
      });
    } else {
      event = new KeyboardEvent(eventType, {
        key: options.key || '',
        code: options.code || '',
        keyCode: options.keyCode || 0,
        which: options.which || 0,
        charCode: options.charCode || 0,
        bubbles: options.bubbles !== false,
        cancelable: options.cancelable !== false,
        shiftKey: options.shiftKey || false,
        ctrlKey: options.ctrlKey || false,
        altKey: options.altKey || false,
        metaKey: options.metaKey || false
      });
    }
    
    element.dispatchEvent(event);
  }
  
  /**
   * Calculate delay with human-like variation
   */
  calculateDelay(params) {
    const baseDelay = this.config.baseDelay;
    const variation = params.speedVariation;
    
    // Gaussian-like distribution using Box-Muller transform approximation
    const u1 = Math.random();
    const u2 = Math.random();
    const gaussian = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    
    // Apply variation with gaussian distribution
    const delay = baseDelay * (1 + gaussian * variation);
    
    // Ensure delay is positive and within reasonable bounds
    return Math.max(20, Math.min(delay, baseDelay * 3));
  }
  
  /**
   * Determine if a thinking pause should occur
   */
  shouldThinkingPause(char, text, charIndex, params) {
    // Check for sentence endings
    const isSentenceEnd = ['.', '!', '?'].includes(char);
    
    // Check for paragraph endings (double newline or end of text)
    const isParagraphEnd = char === '\n' && (charIndex + 1 >= text.length || text[charIndex + 1] === '\n');
    
    // Check for end of text
    const isEndOfText = charIndex >= text.length - 1;
    
    if (isSentenceEnd || isParagraphEnd || isEndOfText) {
      return Math.random() < params.thinkingPauseChance;
    }
    
    return false;
  }
  
  /**
   * Get key name from character
   */
  getKeyFromChar(char) {
    const specialKeys = {
      ' ': ' ',
      '\n': 'Enter',
      '\t': 'Tab',
      '\r': 'Enter'
    };
    
    if (specialKeys.hasOwnProperty(char)) {
      return specialKeys[char];
    }
    
    return char;
  }
  
  /**
   * Generate a random number in a range
   */
  randomRange(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  
  /**
   * Sleep for a specified number of milliseconds
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Stop typing immediately
   */
  stop() {
    this.isTyping = false;
    if (this.currentTimeout) {
      clearTimeout(this.currentTimeout);
      this.currentTimeout = null;
    }
  }
}

// Export for use in content script
window.TypingSimulator = TypingSimulator;
