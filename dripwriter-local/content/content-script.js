/**
 * DripWriter Local - Content Script
 * 
 * Listens for messages from background/popup, finds the Google Docs editor area,
 * and triggers the typing simulator when commanded.
 */

// Import typing simulator (will be available via script injection order)
let typingSimulator = null;

// Current typing state
let isTyping = false;
let shouldStop = false;
let currentTimeout = null;

/**
 * Initialize the content script
 */
async function init() {
  // Wait for the typing simulator to be loaded
  await waitForTypingSimulator();
  
  // Set up message listener
  chrome.runtime.onMessage.addListener(handleMessage);
  
  console.log('[DripWriter] Content script initialized');
}

/**
 * Wait for the typing simulator module to be available
 */
async function waitForTypingSimulator() {
  return new Promise((resolve) => {
    const checkInterval = setInterval(() => {
      if (typeof TypingSimulator !== 'undefined') {
        clearInterval(checkInterval);
        typingSimulator = new TypingSimulator();
        resolve();
      }
    }, 100);
    
    // Timeout after 5 seconds
    setTimeout(() => {
      clearInterval(checkInterval);
      resolve();
    }, 5000);
  });
}

/**
 * Handle messages from background or popup
 */
async function handleMessage(message, sender, sendResponse) {
  try {
    switch (message.action) {
      case 'startTyping':
        await startTyping(
          message.text,
          message.startIndex,
          message.durationMinutes,
          message.humanizationLevel,
          message.startTime
        );
        sendResponse({ success: true });
        break;
        
      case 'resumeTyping':
        await resumeTyping(message.startIndex);
        sendResponse({ success: true });
        break;
        
      case 'stopTyping':
        stopTyping();
        sendResponse({ success: true });
        break;
        
      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('[DripWriter] Error handling message:', error);
    sendResponse({ success: false, error: error.message });
  }
  
  return true; // Keep message channel open for async response
}

/**
 * Start typing the text
 */
async function startTyping(text, startIndex, durationMinutes, humanizationLevel, startTime) {
  if (isTyping) {
    console.log('[DripWriter] Already typing, ignoring start request');
    return;
  }
  
  isTyping = true;
  shouldStop = false;
  
  console.log('[DripWriter] Starting typing from index', startIndex);
  
  // Find the editor element
  const editorElement = findGoogleDocsEditor();
  
  if (!editorElement) {
    console.error('[DripWriter] Could not find Google Docs editor');
    throw new Error('Could not find Google Docs editor. Please make sure the document is loaded.');
  }
  
  // Focus the editor
  focusEditor(editorElement);
  
  // Calculate timing parameters
  const totalCharacters = text.length;
  const remainingCharacters = totalCharacters - startIndex;
  const durationMs = durationMinutes * 60 * 1000;
  const elapsedMs = Date.now() - startTime;
  const remainingDurationMs = Math.max(0, durationMs - elapsedMs);
  
  // Calculate average delay per character
  const avgDelayPerChar = remainingDurationMs / remainingCharacters;
  
  // Configure typing simulator
  typingSimulator.configure({
    humanizationLevel: humanizationLevel,
    baseDelay: avgDelayPerChar,
    onProgress: (typedCount) => {
      // Report progress to background
      chrome.runtime.sendMessage({
        action: 'updateProgress',
        typedCharacters: startIndex + typedCount
      }).catch(() => {});
    },
    onComplete: () => {
      isTyping = false;
      console.log('[DripWriter] Typing completed');
      
      // Notify background script
      chrome.runtime.sendMessage({
        action: 'typingComplete'
      }).catch(() => {});
    },
    shouldStop: () => shouldStop
  });
  
  // Start typing
  const textToType = text.substring(startIndex);
  await typingSimulator.typeText(editorElement, textToType, startIndex);
}

/**
 * Resume typing from a specific index
 */
async function resumeTyping(startIndex) {
  if (isTyping) {
    console.log('[DripWriter] Already typing, ignoring resume request');
    return;
  }
  
  isTyping = true;
  shouldStop = false;
  
  console.log('[DripWriter] Resuming typing from index', startIndex);
  
  // Get the saved state
  const result = await chrome.storage.local.get([
    'draftText',
    'durationMinutes',
    'humanizationLevel',
    'startTime'
  ]);
  
  if (!result.draftText) {
    console.error('[DripWriter] No draft text found in storage');
    throw new Error('No draft text found. Please restart the drip.');
  }
  
  // Find the editor element
  const editorElement = findGoogleDocsEditor();
  
  if (!editorElement) {
    console.error('[DripWriter] Could not find Google Docs editor');
    throw new Error('Could not find Google Docs editor. Please make sure the document is loaded.');
  }
  
  // Focus the editor
  focusEditor(editorElement);
  
  // Calculate timing parameters
  const text = result.draftText;
  const totalCharacters = text.length;
  const remainingCharacters = totalCharacters - startIndex;
  const durationMs = result.durationMinutes * 60 * 1000;
  const elapsedMs = Date.now() - result.startTime;
  const remainingDurationMs = Math.max(0, durationMs - elapsedMs);
  
  // Calculate average delay per character
  const avgDelayPerChar = remainingDurationMs / remainingCharacters;
  
  // Configure typing simulator
  typingSimulator.configure({
    humanizationLevel: result.humanizationLevel,
    baseDelay: avgDelayPerChar,
    onProgress: (typedCount) => {
      // Report progress to background
      chrome.runtime.sendMessage({
        action: 'updateProgress',
        typedCharacters: startIndex + typedCount
      }).catch(() => {});
    },
    onComplete: () => {
      isTyping = false;
      console.log('[DripWriter] Typing completed');
      
      // Notify background script
      chrome.runtime.sendMessage({
        action: 'typingComplete'
      }).catch(() => {});
    },
    shouldStop: () => shouldStop
  });
  
  // Start typing
  const textToType = text.substring(startIndex);
  await typingSimulator.typeText(editorElement, textToType, startIndex);
}

/**
 * Stop typing
 */
function stopTyping() {
  shouldStop = true;
  isTyping = false;
  
  if (currentTimeout) {
    clearTimeout(currentTimeout);
    currentTimeout = null;
  }
  
  console.log('[DripWriter] Typing stopped');
}

/**
 * Find the Google Docs editor element
 * 
 * Google Docs uses a complex structure with multiple iframes and divs.
 * The main editable area is typically a div with role="textbox" or contenteditable.
 */
function findGoogleDocsEditor() {
  // Try multiple selectors to find the editor
  const selectors = [
    // Primary selector - the main editing canvas
    '.kix-appview-editor',
    // Alternative - contenteditable elements
    '[contenteditable="true"]',
    // Textbox role
    '[role="textbox"]',
    // Paragraph elements within the editor
    '.kix-paragraphrenderer',
    // Canvas view
    '#docs-editor',
    // Inner text container
    '.kix-textview',
    // Document container
    '.docs-text-container',
    // Fallback - any element with spellcheck
    '[spellcheck="true"]'
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      console.log('[DripWriter] Found editor with selector:', selector);
      return element;
    }
  }
  
  // If no selector works, try to find any element that might be editable
  const allElements = document.querySelectorAll('*');
  for (const el of allElements) {
    if (el.isContentEditable || el.getAttribute('contenteditable') === 'true') {
      console.log('[DripWriter] Found contenteditable element');
      return el;
    }
  }
  
  return null;
}

/**
 * Focus the editor element
 */
function focusEditor(element) {
  if (!element) return;
  
  // Scroll into view
  element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  
  // Focus the element
  element.focus();
  
  // Also try to focus any parent containers that might need it
  let parent = element.parentElement;
  while (parent && parent !== document.body) {
    if (parent.tabIndex >= 0) {
      parent.focus();
    }
    parent = parent.parentElement;
  }
  
  console.log('[DripWriter] Editor focused');
}

// Initialize when the DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
