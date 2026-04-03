/**
 * DripWriter Local - Background Service Worker
 * 
 * Manages global state, chrome.storage, chrome.alarms for long-duration scheduling,
 * and relays messages between popup and content script.
 */

// Global state for the current drip session
let dripState = {
  status: 'ready', // ready, dripping, paused, completed, stopped
  text: '',
  totalCharacters: 0,
  typedCharacters: 0,
  durationMinutes: 30,
  humanizationLevel: 1,
  startTime: null,
  alarmName: 'dripwriter-drip'
};

/**
 * Initialize the background script
 */
async function init() {
  // Load saved state from storage
  await loadState();
  
  // Set up alarm listener for long-duration drips
  chrome.alarms.onAlarm.addListener(handleAlarm);
  
  // Set up message listener
  chrome.runtime.onMessage.addListener(handleMessage);
  
  // If we were dripping when the service worker was killed, resume
  if (dripState.status === 'dripping' && dripState.typedCharacters < dripState.totalCharacters) {
    // Check if enough time has passed to continue
    const now = Date.now();
    const elapsed = now - dripState.startTime;
    const expectedProgress = calculateExpectedProgress(elapsed, dripState.durationMinutes);
    
    if (expectedProgress > dripState.typedCharacters / dripState.totalCharacters) {
      // We're behind schedule, resume dripping
      resumeDripFromBackground();
    } else {
      // Set an alarm to wake up later
      const nextCheckTime = calculateNextCheckTime(dripState.startTime, dripState.durationMinutes, dripState.typedCharacters, dripState.totalCharacters);
      setAlarm(nextCheckTime);
    }
  }
}

/**
 * Load state from chrome.storage.local
 */
async function loadState() {
  try {
    const result = await chrome.storage.local.get([
      'draftText',
      'totalCharacters',
      'typedCharacters',
      'durationMinutes',
      'humanizationLevel',
      'status',
      'startTime'
    ]);
    
    if (result.draftText !== undefined) {
      dripState.text = result.draftText;
    }
    
    if (result.totalCharacters !== undefined) {
      dripState.totalCharacters = result.totalCharacters;
    }
    
    if (result.typedCharacters !== undefined) {
      dripState.typedCharacters = result.typedCharacters;
    }
    
    if (result.durationMinutes !== undefined) {
      dripState.durationMinutes = result.durationMinutes;
    }
    
    if (result.humanizationLevel !== undefined) {
      dripState.humanizationLevel = result.humanizationLevel;
    }
    
    if (result.status !== undefined) {
      dripState.status = result.status;
    }
    
    if (result.startTime !== undefined) {
      dripState.startTime = result.startTime;
    }
  } catch (error) {
    console.error('Error loading state in background:', error);
  }
}

/**
 * Save state to chrome.storage.local
 */
async function saveState() {
  try {
    await chrome.storage.local.set({
      draftText: dripState.text,
      totalCharacters: dripState.totalCharacters,
      typedCharacters: dripState.typedCharacters,
      durationMinutes: dripState.durationMinutes,
      humanizationLevel: dripState.humanizationLevel,
      status: dripState.status,
      startTime: dripState.startTime
    });
  } catch (error) {
    console.error('Error saving state in background:', error);
  }
}

/**
 * Handle messages from popup or content script
 */
async function handleMessage(message, sender, sendResponse) {
  try {
    switch (message.action) {
      case 'startDrip':
        await startDrip(
          message.text,
          message.durationMinutes,
          message.humanizationLevel,
          message.startFromBeginning !== false
        );
        sendResponse({ success: true });
        break;
        
      case 'pauseDrip':
        await pauseDrip();
        sendResponse({ success: true });
        break;
        
      case 'resumeDrip':
        await resumeDrip();
        sendResponse({ success: true });
        break;
        
      case 'stopDrip':
        await stopDrip();
        sendResponse({ success: true });
        break;
        
      case 'getProgress':
        sendResponse({
          typedCharacters: dripState.typedCharacters,
          totalCharacters: dripState.totalCharacters,
          status: dripState.status
        });
        break;
        
      case 'typingComplete':
        await handleTypingComplete();
        sendResponse({ success: true });
        break;
        
      case 'updateProgress':
        await handleUpdateProgress(message.typedCharacters);
        sendResponse({ success: true });
        break;
        
      default:
        sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendResponse({ success: false, error: error.message });
  }
  
  return true; // Keep message channel open for async response
}

/**
 * Start the drip process
 */
async function startDrip(text, durationMinutes, humanizationLevel, startFromBeginning = true) {
  // Clear any existing alarm
  await chrome.alarms.clear(dripState.alarmName);
  
  // Update state
  dripState.text = text;
  dripState.totalCharacters = text.length;
  dripState.durationMinutes = durationMinutes;
  dripState.humanizationLevel = humanizationLevel;
  dripState.status = 'dripping';
  dripState.startTime = Date.now();
  
  if (startFromBeginning) {
    dripState.typedCharacters = 0;
  }
  
  await saveState();
  
  // Find the Google Docs tab and start dripping
  const tab = await findGoogleDocsTab();
  
  if (!tab) {
    console.error('No Google Docs tab found');
    dripState.status = 'stopped';
    await saveState();
    throw new Error('No Google Docs tab found. Please open a Google Doc.');
  }
  
  // Send message to content script to start typing
  try {
    await chrome.tabs.sendMessage(tab.id, {
      action: 'startTyping',
      text: text,
      startIndex: dripState.typedCharacters,
      durationMinutes: durationMinutes,
      humanizationLevel: humanizationLevel,
      startTime: dripState.startTime
    });
  } catch (error) {
    // Content script might not be loaded yet, inject it
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/content-script.js']
    });
    
    // Wait a moment for the content script to initialize
    await sleep(500);
    
    // Try again
    await chrome.tabs.sendMessage(tab.id, {
      action: 'startTyping',
      text: text,
      startIndex: dripState.typedCharacters,
      durationMinutes: durationMinutes,
      humanizationLevel: humanizationLevel,
      startTime: dripState.startTime
    });
  }
}

/**
 * Pause the drip process
 */
async function pauseDrip() {
  dripState.status = 'paused';
  await saveState();
  
  // Clear any existing alarm
  await chrome.alarms.clear(dripState.alarmName);
  
  // Notify popup
  notifyPopup('progressUpdate', {
    typedCharacters: dripState.typedCharacters,
    status: dripState.status
  });
}

/**
 * Resume the drip process
 */
async function resumeDrip() {
  dripState.status = 'dripping';
  await saveState();
  
  // Find the Google Docs tab and resume
  const tab = await findGoogleDocsTab();
  
  if (!tab) {
    throw new Error('No Google Docs tab found. Please open the Google Doc.');
  }
  
  // Resume from where we left off
  await chrome.tabs.sendMessage(tab.id, {
    action: 'resumeTyping',
    startIndex: dripState.typedCharacters
  });
  
  // Notify popup
  notifyPopup('progressUpdate', {
    typedCharacters: dripState.typedCharacters,
    status: dripState.status
  });
}

/**
 * Stop the drip process
 */
async function stopDrip() {
  dripState.status = 'stopped';
  dripState.typedCharacters = 0;
  await saveState();
  
  // Clear any existing alarm
  await chrome.alarms.clear(dripState.alarmName);
  
  // Notify content script to stop
  const tab = await findGoogleDocsTab();
  if (tab) {
    try {
      await chrome.tabs.sendMessage(tab.id, { action: 'stopTyping' });
    } catch (error) {
      // Tab might be closed, ignore
    }
  }
  
  // Notify popup
  notifyPopup('progressUpdate', {
    typedCharacters: 0,
    status: dripState.status
  });
}

/**
 * Handle typing completion from content script
 */
async function handleTypingComplete() {
  dripState.typedCharacters = dripState.totalCharacters;
  dripState.status = 'completed';
  await saveState();
  
  // Clear any existing alarm
  await chrome.alarms.clear(dripState.alarmName);
  
  // Notify popup
  notifyPopup('dripCompleted', {});
}

/**
 * Handle progress update from content script
 */
async function handleUpdateProgress(typedCharacters) {
  dripState.typedCharacters = typedCharacters;
  await saveState();
  
  // Notify popup
  notifyPopup('progressUpdate', {
    typedCharacters: dripState.typedCharacters,
    status: dripState.status
  });
}

/**
 * Handle alarm for long-duration drips
 */
async function handleAlarm(alarm) {
  if (alarm.name !== dripState.alarmName) {
    return;
  }
  
  if (dripState.status !== 'dripping') {
    return;
  }
  
  // Resume dripping
  await resumeDripFromBackground();
}

/**
 * Resume dripping from background (after browser restart or long pause)
 */
async function resumeDripFromBackground() {
  const tab = await findGoogleDocsTab();
  
  if (!tab) {
    // No Google Docs tab open, set another alarm
    const nextCheckTime = calculateNextCheckTime(dripState.startTime, dripState.durationMinutes, dripState.typedCharacters, dripState.totalCharacters);
    setAlarm(nextCheckTime);
    return;
  }
  
  // Send message to content script to resume
  try {
    await chrome.tabs.sendMessage(tab.id, {
      action: 'resumeTyping',
      startIndex: dripState.typedCharacters
    });
  } catch (error) {
    // Content script might need to be re-injected
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/content-script.js']
    });
    
    await sleep(500);
    
    await chrome.tabs.sendMessage(tab.id, {
      action: 'resumeTyping',
      startIndex: dripState.typedCharacters
    });
  }
}

/**
 * Set an alarm to wake up at a specific time
 */
async function setAlarm(delayInMinutes) {
  await chrome.alarms.create(dripState.alarmName, {
    delayInMinutes: Math.max(1, delayInMinutes)
  });
}

/**
 * Calculate expected progress based on elapsed time
 */
function calculateExpectedProgress(elapsedMs, durationMinutes) {
  const durationMs = durationMinutes * 60 * 1000;
  return Math.min(1, elapsedMs / durationMs);
}

/**
 * Calculate when to next check for progress
 */
function calculateNextCheckTime(startTime, durationMinutes, typedCharacters, totalCharacters) {
  const durationMs = durationMinutes * 60 * 1000;
  const progress = typedCharacters / totalCharacters;
  const expectedElapsed = progress * durationMs;
  const actualElapsed = Date.now() - startTime;
  
  // Check in 1 minute or when we should have made more progress
  const nextCheckMs = Math.max(60 * 1000, expectedElapsed - actualElapsed + 60 * 1000);
  return nextCheckMs / (60 * 1000); // Convert to minutes
}

/**
 * Find an open Google Docs tab
 */
async function findGoogleDocsTab() {
  const tabs = await chrome.tabs.query({ url: 'https://docs.google.com/document/*' });
  return tabs[0] || null;
}

/**
 * Notify popup of progress update
 */
function notifyPopup(type, data) {
  chrome.runtime.sendMessage({ type, ...data }).catch(() => {
    // Popup might be closed, ignore
  });
}

/**
 * Sleep for a specified number of milliseconds
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Initialize when the service worker starts
init();
