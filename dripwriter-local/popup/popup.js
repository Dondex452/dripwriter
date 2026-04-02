/**
 * DripWriter Local - Popup JavaScript
 * 
 * Handles all UI interactions, state management, and communication with background script.
 * Persists draft text, progress, and settings in chrome.storage.local.
 */

// DOM Elements
const elements = {
  draftText: document.getElementById('draft-text'),
  charCount: document.getElementById('char-count'),
  statusBadge: document.getElementById('status-badge'),
  docWarning: document.getElementById('doc-warning'),
  durationBtns: document.querySelectorAll('.duration-btn'),
  customDuration: document.getElementById('custom-duration'),
  customUnit: document.getElementById('custom-unit'),
  setCustomDuration: document.getElementById('set-custom-duration'),
  selectedDuration: document.getElementById('selected-duration'),
  humanizationSlider: document.getElementById('humanization-slider'),
  humanizationValue: document.getElementById('humanization-value'),
  progressBar: document.getElementById('progress-bar'),
  progressPercent: document.getElementById('progress-percent'),
  charsTyped: document.getElementById('chars-typed'),
  timeRemaining: document.getElementById('time-remaining'),
  btnStart: document.getElementById('btn-start'),
  btnPause: document.getElementById('btn-pause'),
  btnResume: document.getElementById('btn-resume'),
  btnStop: document.getElementById('btn-stop'),
  toastContainer: document.getElementById('toast-container')
};

// State
let currentState = {
  status: 'ready', // ready, dripping, paused, completed, stopped
  draftText: '',
  totalCharacters: 0,
  typedCharacters: 0,
  durationMinutes: 30,
  humanizationLevel: 1, // 0=low, 1=medium, 2=high
  startTime: null,
  estimatedEndTime: null
};

// Humanization labels
const humanizationLabels = ['Low', 'Medium', 'High'];

/**
 * Initialize the popup
 */
async function init() {
  // Load saved state from storage
  await loadState();
  
  // Set up event listeners
  setupEventListeners();
  
  // Check if we're on a Google Doc
  await checkGoogleDoc();
  
  // Update UI based on current state
  updateUI();
  
  // Start polling for state updates if dripping
  if (currentState.status === 'dripping' || currentState.status === 'paused') {
    startProgressPolling();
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
      'startTime',
      'estimatedEndTime'
    ]);
    
    if (result.draftText !== undefined) {
      currentState.draftText = result.draftText;
      elements.draftText.value = result.draftText;
      updateCharCount();
    }
    
    if (result.totalCharacters !== undefined) {
      currentState.totalCharacters = result.totalCharacters;
    }
    
    if (result.typedCharacters !== undefined) {
      currentState.typedCharacters = result.typedCharacters;
    }
    
    if (result.durationMinutes !== undefined) {
      currentState.durationMinutes = result.durationMinutes;
      updateSelectedDurationDisplay();
    }
    
    if (result.humanizationLevel !== undefined) {
      currentState.humanizationLevel = result.humanizationLevel;
      elements.humanizationSlider.value = result.humanizationLevel;
      updateHumanizationDisplay();
    }
    
    if (result.status !== undefined) {
      currentState.status = result.status;
    }
    
    if (result.startTime !== undefined) {
      currentState.startTime = result.startTime;
    }
    
    if (result.estimatedEndTime !== undefined) {
      currentState.estimatedEndTime = result.estimatedEndTime;
    }
  } catch (error) {
    console.error('Error loading state:', error);
    showToast('Error loading saved state', 'error');
  }
}

/**
 * Save state to chrome.storage.local
 */
async function saveState() {
  try {
    await chrome.storage.local.set({
      draftText: currentState.draftText,
      totalCharacters: currentState.totalCharacters,
      typedCharacters: currentState.typedCharacters,
      durationMinutes: currentState.durationMinutes,
      humanizationLevel: currentState.humanizationLevel,
      status: currentState.status,
      startTime: currentState.startTime,
      estimatedEndTime: currentState.estimatedEndTime
    });
  } catch (error) {
    console.error('Error saving state:', error);
  }
}

/**
 * Set up all event listeners
 */
function setupEventListeners() {
  // Draft text input
  elements.draftText.addEventListener('input', () => {
    currentState.draftText = elements.draftText.value;
    currentState.totalCharacters = currentState.draftText.length;
    currentState.typedCharacters = 0; // Reset progress on text change
    updateCharCount();
    saveState();
  });
  
  // Duration preset buttons
  elements.durationBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const duration = parseInt(btn.dataset.duration);
      setDuration(duration);
      
      // Update active button
      elements.durationBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      // Clear custom duration input
      elements.customDuration.value = '';
    });
  });
  
  // Custom duration button
  elements.setCustomDuration.addEventListener('click', () => {
    const value = parseInt(elements.customDuration.value);
    const unit = elements.customUnit.value;
    
    if (!value || value < 1) {
      showToast('Please enter a valid duration', 'error');
      return;
    }
    
    let duration;
    switch (unit) {
      case 'minutes':
        duration = value;
        break;
      case 'hours':
        duration = value * 60;
        break;
      case 'days':
        duration = value * 60 * 24;
        break;
      default:
        duration = value;
    }
    
    setDuration(duration);
    
    // Clear preset button selection
    elements.durationBtns.forEach(b => b.classList.remove('active'));
  });
  
  // Humanization slider
  elements.humanizationSlider.addEventListener('input', () => {
    currentState.humanizationLevel = parseInt(elements.humanizationSlider.value);
    updateHumanizationDisplay();
    saveState();
  });
  
  // Control buttons
  elements.btnStart.addEventListener('click', startDrip);
  elements.btnPause.addEventListener('click', pauseDrip);
  elements.btnResume.addEventListener('click', resumeDrip);
  elements.btnStop.addEventListener('click', stopDrip);
}

/**
 * Set duration and update display
 */
function setDuration(minutes) {
  currentState.durationMinutes = minutes;
  updateSelectedDurationDisplay();
  saveState();
}

/**
 * Update selected duration display
 */
function updateSelectedDurationDisplay() {
  const minutes = currentState.durationMinutes;
  let display;
  
  if (minutes < 60) {
    display = `${minutes} minutes`;
  } else if (minutes < 1440) {
    const hours = minutes / 60;
    display = `${hours} hour${hours !== 1 ? 's' : ''}`;
  } else {
    const days = minutes / 1440;
    display = `${days} day${days !== 1 ? 's' : ''}`;
  }
  
  elements.selectedDuration.innerHTML = `Selected: <span class="text-blue-400 font-medium">${display}</span>`;
}

/**
 * Update character count display
 */
function updateCharCount() {
  const count = elements.draftText.value.length;
  elements.charCount.textContent = `(${count.toLocaleString()} characters)`;
}

/**
 * Update humanization display
 */
function updateHumanizationDisplay() {
  const level = parseInt(elements.humanizationSlider.value);
  elements.humanizationValue.textContent = `(${humanizationLabels[level]})`;
}

/**
 * Check if current tab is a Google Doc
 */
async function checkGoogleDoc() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    if (!tab || !tab.url || !tab.url.includes('docs.google.com/document')) {
      elements.docWarning.classList.remove('hidden');
      return false;
    }
    
    elements.docWarning.classList.add('hidden');
    return true;
  } catch (error) {
    console.error('Error checking tab:', error);
    elements.docWarning.classList.remove('hidden');
    return false;
  }
}

/**
 * Update UI based on current state
 */
function updateUI() {
  // Update status badge
  elements.statusBadge.className = `px-2 py-1 text-xs rounded-full status-${currentState.status}`;
  elements.statusBadge.textContent = capitalizeFirst(currentState.status);
  
  // Update progress
  const percent = currentState.totalCharacters > 0 
    ? Math.round((currentState.typedCharacters / currentState.totalCharacters) * 100)
    : 0;
  
  elements.progressBar.style.width = `${percent}%`;
  elements.progressPercent.textContent = `${percent}%`;
  elements.charsTyped.textContent = `${currentState.typedCharacters.toLocaleString()} / ${currentState.totalCharacters.toLocaleString()} characters`;
  
  // Update time remaining
  updateTimeRemaining();
  
  // Update button states
  updateButtonStates();
}

/**
 * Update button enabled/disabled states
 */
function updateButtonStates() {
  const isReady = currentState.status === 'ready' || currentState.status === 'completed' || currentState.status === 'stopped';
  const isDripping = currentState.status === 'dripping';
  const isPaused = currentState.status === 'paused';
  const hasText = currentState.draftText.length > 0;
  const hasProgress = currentState.typedCharacters > 0 && currentState.typedCharacters < currentState.totalCharacters;
  
  elements.btnStart.disabled = !isReady || !hasText;
  elements.btnPause.disabled = !isDripping;
  elements.btnResume.disabled = !isPaused;
  elements.btnStop.disabled = !isDripping && !isPaused;
}

/**
 * Update time remaining display
 */
function updateTimeRemaining() {
  if (!currentState.startTime || currentState.status === 'completed') {
    elements.timeRemaining.textContent = '~0m remaining';
    return;
  }
  
  const now = Date.now();
  const elapsed = now - currentState.startTime;
  const totalDuration = currentState.durationMinutes * 60 * 1000;
  const progress = currentState.totalCharacters > 0 
    ? currentState.typedCharacters / currentState.totalCharacters 
    : 0;
  
  if (progress >= 1) {
    elements.timeRemaining.textContent = 'Completed!';
    return;
  }
  
  const estimatedTotal = elapsed / progress;
  const remaining = estimatedTotal - elapsed;
  
  if (remaining < 0) {
    elements.timeRemaining.textContent = '~0m remaining';
    return;
  }
  
  const remainingMinutes = Math.round(remaining / (60 * 1000));
  
  if (remainingMinutes < 60) {
    elements.timeRemaining.textContent = `~${remainingMinutes}m remaining`;
  } else if (remainingMinutes < 1440) {
    const hours = Math.round(remainingMinutes / 60);
    elements.timeRemaining.textContent = `~${hours}h remaining`;
  } else {
    const days = Math.round(remainingMinutes / 1440);
    elements.timeRemaining.textContent = `~${days}d remaining`;
  }
}

/**
 * Start the drip process
 */
async function startDrip() {
  const isOnGoogleDoc = await checkGoogleDoc();
  
  if (!isOnGoogleDoc) {
    showToast('Please open a Google Doc first', 'error');
    return;
  }
  
  if (currentState.draftText.length === 0) {
    showToast('Please enter some text to drip', 'error');
    return;
  }
  
  try {
    // Send message to background script to start dripping
    await chrome.runtime.sendMessage({
      action: 'startDrip',
      text: currentState.draftText,
      durationMinutes: currentState.durationMinutes,
      humanizationLevel: currentState.humanizationLevel,
      startFromBeginning: currentState.status !== 'paused'
    });
    
    // Update local state
    currentState.status = 'dripping';
    currentState.startTime = Date.now();
    currentState.totalCharacters = currentState.draftText.length;
    
    if (currentState.status !== 'paused') {
      currentState.typedCharacters = 0;
    }
    
    await saveState();
    updateUI();
    
    showToast('Started dripping text!', 'success');
    startProgressPolling();
  } catch (error) {
    console.error('Error starting drip:', error);
    showToast('Error starting drip: ' + error.message, 'error');
  }
}

/**
 * Pause the drip process
 */
async function pauseDrip() {
  try {
    await chrome.runtime.sendMessage({ action: 'pauseDrip' });
    
    currentState.status = 'paused';
    await saveState();
    updateUI();
    
    showToast('Drip paused', 'info');
  } catch (error) {
    console.error('Error pausing drip:', error);
    showToast('Error pausing: ' + error.message, 'error');
  }
}

/**
 * Resume the drip process
 */
async function resumeDrip() {
  const isOnGoogleDoc = await checkGoogleDoc();
  
  if (!isOnGoogleDoc) {
    showToast('Please open the Google Doc to resume', 'error');
    return;
  }
  
  try {
    await chrome.runtime.sendMessage({ action: 'resumeDrip' });
    
    currentState.status = 'dripping';
    await saveState();
    updateUI();
    
    showToast('Resumed dripping', 'success');
  } catch (error) {
    console.error('Error resuming drip:', error);
    showToast('Error resuming: ' + error.message, 'error');
  }
}

/**
 * Stop the drip process
 */
async function stopDrip() {
  try {
    await chrome.runtime.sendMessage({ action: 'stopDrip' });
    
    currentState.status = 'stopped';
    currentState.typedCharacters = 0;
    await saveState();
    updateUI();
    
    showToast('Drip stopped', 'info');
  } catch (error) {
    console.error('Error stopping drip:', error);
    showToast('Error stopping: ' + error.message, 'error');
  }
}

/**
 * Poll for progress updates from background script
 */
let progressPollingInterval = null;

function startProgressPolling() {
  // Clear any existing polling
  if (progressPollingInterval) {
    clearInterval(progressPollingInterval);
  }
  
  // Poll every 2 seconds for progress updates
  progressPollingInterval = setInterval(async () => {
    try {
      const result = await chrome.runtime.sendMessage({ action: 'getProgress' });
      
      if (result) {
        currentState.typedCharacters = result.typedCharacters || 0;
        currentState.status = result.status || currentState.status;
        
        if (result.status === 'completed') {
          currentState.status = 'completed';
          clearInterval(progressPollingInterval);
        }
        
        await saveState();
        updateUI();
      }
    } catch (error) {
      // Silently ignore errors during polling
    }
  }, 2000);
}

/**
 * Show a toast notification
 */
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  
  const colors = {
    success: 'bg-green-600',
    error: 'bg-red-600',
    info: 'bg-blue-600',
    warning: 'bg-yellow-600'
  };
  
  toast.className = `${colors[type]} text-white px-4 py-3 rounded-lg shadow-lg text-sm toast pointer-events-auto`;
  toast.textContent = message;
  
  elements.toastContainer.appendChild(toast);
  
  // Auto-remove after 3 seconds
  setTimeout(() => {
    toast.classList.add('hiding');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3000);
}

/**
 * Capitalize first letter of a string
 */
function capitalizeFirst(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'progressUpdate') {
    currentState.typedCharacters = message.typedCharacters;
    currentState.status = message.status;
    updateUI();
    saveState();
  }
  
  if (message.type === 'dripCompleted') {
    currentState.status = 'completed';
    currentState.typedCharacters = currentState.totalCharacters;
    updateUI();
    saveState();
    showToast('Drip completed successfully!', 'success');
    if (progressPollingInterval) {
      clearInterval(progressPollingInterval);
    }
  }
});

// Initialize on load
document.addEventListener('DOMContentLoaded', init);

// Also initialize when popup opens (in case state changed while closed)
init();
