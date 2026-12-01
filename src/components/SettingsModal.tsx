import React, { useState } from 'react';
import { APP_VERSION, AppSettings, GAME_NAME } from '../config/appDefaults';
import { nextId } from '../engine/simulation';
import { FeedbackReport, GameState } from '../types/game';
import {
  clearFeedbackReports,
  decodeSaveBackup,
  encodeSaveBackup,
  loadFeedbackReports,
  saveFeedbackReport,
} from '../utils/storage';
import {
  BugIcon,
  CloseIcon,
  GearIcon,
  HomeBuildIcon,
  LightbulbIcon,
  LockIcon,
  MicIcon,
  SparkleIcon,
  UsersSimIcon,
} from './Icons';

interface SettingsModalProps {
  settings: AppSettings;
  gameState: GameState;
  onUpdateSettings: (next: AppSettings) => void;
  onImportState: (nextState: GameState) => void;
  onResetGame: () => void;
  onGrantStarterCash: () => void;
  onClose: () => void;
}

type SettingsTab = 'controls' | 'guide' | 'feedback' | 'parent';

const BUG_WHAT_HAPPENED = [
  { id: 'stuck', label: 'Sim Got Stuck', icon: UsersSimIcon },
  { id: 'button', label: 'Button Did Not Work', icon: GearIcon },
  { id: 'visual', label: 'Room Looked Weird', icon: HomeBuildIcon },
  { id: 'other_bug', label: 'Something Else', icon: SparkleIcon },
];

const BUG_ACTIVITY = [
  { id: 'living', label: 'Playing Live Mode' },
  { id: 'building', label: 'Buying or Building' },
  { id: 'cas', label: 'Customizing a Sim' },
  { id: 'working', label: 'Jobs or Skills' },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  gameState,
  onUpdateSettings,
  onImportState,
  onResetGame,
  onGrantStarterCash,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('controls');
  const [statusBanner, setStatusBanner] = useState<string>('');

  // Backup / Reset state
  const [importCode, setImportCode] = useState('');
  const [confirmResetStep, setConfirmResetStep] = useState(false);

  // Feedback state
  const [feedbackKind, setFeedbackKind] = useState<'bug' | 'idea'>('bug');
  const [bugCategory, setBugCategory] = useState(BUG_WHAT_HAPPENED[0].id);
  const [bugActivity, setBugActivity] = useState(BUG_ACTIVITY[0].id);
  const [feedbackNote, setFeedbackNote] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [reports, setReports] = useState<FeedbackReport[]>(() => loadFeedbackReports());

  // Parent PIN state
  const [pinInput, setPinInput] = useState('');
  const [parentUnlocked, setParentUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [webhookDraft, setWebhookDraft] = useState(settings.parentWebhookUrl);
  const [emailDraft, setEmailDraft] = useState(settings.parentEmail);
  const [newPinDraft, setNewPinDraft] = useState('');

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner((cur) => (cur === msg ? '' : cur));
    }, 3500);
  };

  const handleCopySaveCode = async () => {
    const code = encodeSaveBackup(gameState);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        flashBanner('Save backup code copied to clipboard!');
      } else {
        setImportCode(code);
        flashBanner('Save code placed in the box below — copy and keep it safe!');
      }
    } catch {
      setImportCode(code);
      flashBanner('Save code generated in the box below!');
    }
  };

  const handleRestoreSaveCode = () => {
    const restored = decodeSaveBackup(importCode);
    if (!restored) {
      flashBanner('That save code could not be read. Please check and try again.');
      return;
    }
    onImportState(restored);
    setImportCode('');
    flashBanner('Household save restored!');
  };

  const handleVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      flashBanner('Voice input is not supported in this browser — type a short note instead!');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListening(true);
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript ?? '';
        if (text) {
          setFeedbackNote((prev) => (prev ? `${prev} ${text}` : text));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    const catLabel = BUG_WHAT_HAPPENED.find((b) => b.id === bugCategory)?.label;
    const actLabel = BUG_ACTIVITY.find((a) => a.id === bugActivity)?.label;

    if (feedbackKind === 'idea' && !feedbackNote.trim()) {
      flashBanner('Write or speak your idea first so we can save it!');
      return;
    }

    const report: FeedbackReport = {
      id: nextId('fb'),
      kind: feedbackKind,
      category: feedbackKind === 'bug' ? catLabel : undefined,
      activity: feedbackKind === 'bug' ? actLabel : undefined,
      note: feedbackNote.trim() || (feedbackKind === 'bug' ? `${catLabel} while ${actLabel}` : ''),
      createdAt: new Date().toISOString(),
      appVersion: APP_VERSION,
    };

    const updatedList = saveFeedbackReport(report);
    setReports(updatedList);
    setFeedbackNote('');

    if (settings.parentWebhookUrl) {
      try {
        await fetch(settings.parentWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            game: GAME_NAME,
            version: APP_VERSION,
            text: `[${GAME_NAME} v${APP_VERSION}] ${report.kind.toUpperCase()}: ${
              report.category ? `${report.category} (${report.activity}) — ` : ''
            }${report.note}`,
            report,
          }),
        });
      } catch {
        // Saved locally even when offline
      }
    }

    flashBanner(
      feedbackKind === 'bug'
        ? 'Thank you! Your bug report was saved to the inbox.'
        : 'Awesome idea! Saved to the inbox.'
    );
  };

  const handleUnlockParent = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === settings.parentPin) {
      setParentUnlocked(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError('Incorrect PIN. Please try again.');
    }
  };

  const handleSaveParentConfig = (e: React.FormEvent) => {
    e.preventDefault();
    let updatedPin = settings.parentPin;
    if (newPinDraft.trim().length > 0) {
      if (newPinDraft.trim().length < 4) {
        flashBanner('New PIN must be at least 4 digits/characters.');
        return;
      }
      updatedPin = newPinDraft.trim();
    }
    onUpdateSettings({
      ...settings,
      parentWebhookUrl: webhookDraft.trim(),
      parentEmail: emailDraft.trim(),
      parentPin: updatedPin,
    });
    setNewPinDraft('');
    flashBanner('Parent settings saved!');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        id="settings-modal"
        className="modal-card settings-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Game Settings and Guide"
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <GearIcon size={20} />
            <h2>Settings &amp; Guide</h2>
          </div>
          <button
            type="button"
            id="settings-close-btn"
            className="icon-close-btn"
            onClick={onClose}
            aria-label="Close Settings"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="settings-tabs" role="tablist">
          <button
            type="button"
            id="settings-tab-controls"
            role="tab"
            aria-selected={activeTab === 'controls'}
            className={`tab-chip ${activeTab === 'controls' ? 'active' : ''}`}
            onClick={() => setActiveTab('controls')}
          >
            Controls &amp; Save
          </button>
          <button
            type="button"
            id="settings-tab-guide"
            role="tab"
            aria-selected={activeTab === 'guide'}
            className={`tab-chip ${activeTab === 'guide' ? 'active' : ''}`}
            onClick={() => setActiveTab('guide')}
          >
            How to Play
          </button>
          <button
            type="button"
            id="settings-tab-feedback"
            role="tab"
            aria-selected={activeTab === 'feedback'}
            className={`tab-chip ${activeTab === 'feedback' ? 'active' : ''}`}
            onClick={() => setActiveTab('feedback')}
          >
            Bugs &amp; Ideas
          </button>
          <button
            type="button"
            id="settings-tab-parent"
            role="tab"
            aria-selected={activeTab === 'parent'}
            className={`tab-chip ${activeTab === 'parent' ? 'active' : ''}`}
            onClick={() => setActiveTab('parent')}
          >
            <LockIcon size={13} />
            <span>Parents</span>
          </button>
        </div>

        {statusBanner && (
          <div className="settings-status-banner" role="status">
            {statusBanner}
          </div>
        )}

        <div className="settings-content-scroll">
          {activeTab === 'controls' && (
            <div className="settings-section-stack">
              <div className="setting-row-card">
                <div>
                  <strong>Sound Effects</strong>
                  <p>Cozy UI chimes, Simlish chatter, and celebration tunes</p>
                </div>
                <button
                  type="button"
                  id="toggle-sound-btn"
                  className={`toggle-pill ${settings.soundEnabled ? 'on' : 'off'}`}
                  onClick={() =>
                    onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })
                  }
                >
                  {settings.soundEnabled ? 'Sound ON' : 'Sound OFF'}
                </button>
              </div>

              <div className="setting-row-card">
                <div>
                  <strong>Autonomous Sims (Free Will)</strong>
                  <p>Idle Sims take care of their own Needs and hobbies automatically</p>
                </div>
                <button
                  type="button"
                  id="toggle-autonomy-btn"
                  className={`toggle-pill ${settings.autonomyEnabled ? 'on' : 'off'}`}
                  onClick={() =>
                    onUpdateSettings({ ...settings, autonomyEnabled: !settings.autonomyEnabled })
                  }
                >
                  {settings.autonomyEnabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="setting-row-card">
                <div>
                  <strong>Wall Cutaway Mode</strong>
                  <p>Choose how interior and front house walls are displayed</p>
                </div>
                <div className="chip-row">
                  {(['cutaway', 'down', 'full'] as const).map((wm) => (
                    <button
                      key={wm}
                      type="button"
                      className={`mini-chip ${settings.wallMode === wm ? 'active' : ''}`}
                      onClick={() => onUpdateSettings({ ...settings, wallMode: wm })}
                    >
                      {wm === 'cutaway' ? 'Cutaway' : wm === 'down' ? 'Down' : 'Full'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="setting-row-card">
                <div>
                  <strong>Sandbox Free Build Mode</strong>
                  <p>Build and buy furniture for §0, or claim a +§2,500 household grant</p>
                </div>
                <div className="chip-row">
                  <button
                    type="button"
                    id="toggle-freebuild-btn"
                    className={`toggle-pill ${settings.freeBuildMode ? 'on' : 'off'}`}
                    onClick={() =>
                      onUpdateSettings({ ...settings, freeBuildMode: !settings.freeBuildMode })
                    }
                  >
                    {settings.freeBuildMode ? 'Free Build ON' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      onGrantStarterCash();
                      flashBanner('Added +§2,500 Simoleons to your household!');
                    }}
                  >
                    +§2,500 Boost
                  </button>
                </div>
              </div>

              <div className="setting-box">
                <h3>Save Backup &amp; Restore</h3>
                <p>Copy a backup code to move your household to another iPad, phone, or browser.</p>
                <div className="backup-actions">
                  <button type="button" id="copy-save-code-btn" className="secondary-btn" onClick={handleCopySaveCode}>
                    Copy Backup Code
                  </button>
                </div>
                <div className="backup-import-row">
                  <input
                    id="import-save-code-input"
                    type="text"
                    className="text-input"
                    placeholder="Paste backup code here..."
                    value={importCode}
                    onChange={(e) => setImportCode(e.target.value)}
                  />
                  <button
                    type="button"
                    id="restore-save-code-btn"
                    className="primary-btn"
                    onClick={handleRestoreSaveCode}
                  >
                    Restore
                  </button>
                </div>
              </div>

              <div className="setting-box danger-box">
                <h3>Start Over / Reset</h3>
                <p>Reset your lot and household back to Day 1.</p>
                {!confirmResetStep ? (
                  <button
                    type="button"
                    id="reset-step1-btn"
                    className="danger-outline-btn"
                    onClick={() => setConfirmResetStep(true)}
                  >
                    Start Over...
                  </button>
                ) : (
                  <div className="confirm-reset-row">
                    <span>Are you sure you want to erase this household?</span>
                    <div className="chip-row">
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={() => setConfirmResetStep(false)}
                      >
                        Keep Playing
                      </button>
                      <button
                        type="button"
                        id="reset-confirm-btn"
                        className="danger-solid-btn"
                        onClick={() => {
                          onResetGame();
                          setConfirmResetStep(false);
                          onClose();
                        }}
                      >
                        Confirm Reset
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="guide-section" id="how-to-play-guide">
              <div className="guide-card">
                <h3>Goal of Pocket Sims</h3>
                <p>
                  Help your Sims live happy, creative lives! Keep their <strong>6 Needs</strong> green,
                  complete fun <strong>Whims</strong> for bonus Simoleons (§), level up <strong>5 Skills</strong>,
                  earn <strong>Career Promotions</strong>, and expand your dream house!
                </p>
              </div>

              <div className="guide-card">
                <h3>Controls (iPad, Phone &amp; Desktop)</h3>
                <ul>
                  <li><strong>Tap Furniture or Sims:</strong> Opens the Sims Pie Menu with actions like Cook, Sleep, Paint, or Tell Joke.</li>
                  <li><strong>Tap the Ground:</strong> Walk your selected Sim to any open spot.</li>
                  <li><strong>Pan &amp; Zoom Camera:</strong> Drag with 1 finger (or mouse) to look around. Pinch with 2 fingers, scroll wheel, or tap <code>+</code> / <code>-</code> to zoom.</li>
                  <li><strong>Time Speed:</strong> Pause or fast-forward (`1x`, `2x`, `3x`) anytime in the bottom bar.</li>
                </ul>
              </div>

              <div className="guide-card">
                <h3>Needs, Plumbob, Careers &amp; Building</h3>
                <ul>
                  <li><strong>The Plumbob Diamond:</strong> Floats over your active Sim—bright green means Happy, yellow/orange means a Need is getting low!</li>
                  <li><strong>Skills &amp; Money:</strong> Paint on the Easel and sell finished art, code at the PC, or hop in the yellow <strong>Carpool</strong> when it arrives on the street for your daily job shift!</li>
                  <li><strong>Build &amp; Buy Mode:</strong> Tap <strong>Buy</strong> or <strong>Build</strong> in the bottom dock to place new furniture, rotate items (`R` or Rotate button), paint floors, and add walls or doors.</li>
                  <li><strong>Helpful Tip:</strong> Always place a <strong>Craftsman Arch Door</strong> on new room walls so your Sims can walk inside!</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'feedback' && (
            <form onSubmit={handleSubmitFeedback} className="settings-section-stack" id="bugs-ideas-form">
              <div className="chip-row">
                <button
                  type="button"
                  id="feedback-mode-bug"
                  className={`tab-chip ${feedbackKind === 'bug' ? 'active' : ''}`}
                  onClick={() => setFeedbackKind('bug')}
                >
                  <BugIcon size={15} />
                  <span>Report a Bug</span>
                </button>
                <button
                  type="button"
                  id="feedback-mode-idea"
                  className={`tab-chip ${feedbackKind === 'idea' ? 'active' : ''}`}
                  onClick={() => setFeedbackKind('idea')}
                >
                  <LightbulbIcon size={15} />
                  <span>Share an Idea</span>
                </button>
              </div>

              {feedbackKind === 'bug' && (
                <>
                  <div className="setting-box">
                    <h3>1. What happened?</h3>
                    <div className="guided-icon-grid">
                      {BUG_WHAT_HAPPENED.map((item) => {
                        const IconComp = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`guided-card-btn ${bugCategory === item.id ? 'active' : ''}`}
                            onClick={() => setBugCategory(item.id)}
                          >
                            <IconComp size={20} />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="setting-box">
                    <h3>2. What were you doing right before?</h3>
                    <div className="chip-row">
                      {BUG_ACTIVITY.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          className={`mini-chip ${bugActivity === act.id ? 'active' : ''}`}
                          onClick={() => setBugActivity(act.id)}
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="setting-box">
                <h3>{feedbackKind === 'bug' ? '3. Extra details (optional)' : 'What cool feature or furniture should we add?'}</h3>
                <div className="voice-textarea-wrap">
                  <textarea
                    id="feedback-note-input"
                    rows={3}
                    className="text-input"
                    placeholder={
                      feedbackKind === 'bug'
                        ? 'Tell us a little more...'
                        : 'Example: Add pet puppies or a swimming pool!'
                    }
                    value={feedbackNote}
                    onChange={(e) => setFeedbackNote(e.target.value)}
                  />
                  <button
                    type="button"
                    className={`secondary-btn voice-btn ${isListening ? 'listening' : ''}`}
                    onClick={handleVoiceInput}
                  >
                    <MicIcon size={15} />
                    <span>{isListening ? 'Listening...' : 'Speak'}</span>
                  </button>
                </div>
                <button type="submit" id="submit-feedback-btn" className="primary-btn">
                  {feedbackKind === 'bug' ? 'Save Bug Report' : 'Send Idea'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'parent' && (
            <div className="settings-section-stack" id="parent-section">
              {!parentUnlocked ? (
                <form onSubmit={handleUnlockParent} className="setting-box parent-pin-box">
                  <h3>Parent Area (PIN Protected)</h3>
                  <p>Enter your Parent PIN to view saved reports and configure notifications.</p>
                  <div className="backup-import-row">
                    <input
                      id="parent-pin-input"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      className="text-input"
                      placeholder="Enter Parent PIN"
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value)}
                    />
                    <button type="submit" id="parent-pin-unlock-btn" className="primary-btn">
                      Unlock
                    </button>
                  </div>
                  {pinError && <p className="pin-error-text">{pinError}</p>}
                </form>
              ) : (
                <>
                  <form onSubmit={handleSaveParentConfig} className="setting-box">
                    <h3>Notification &amp; Security Settings</h3>
                    <label className="field-label" htmlFor="parent-webhook-input">
                      Parent Webhook URL (Telegram / Discord / Custom JSON)
                      <input
                        id="parent-webhook-input"
                        type="url"
                        className="text-input"
                        placeholder="https://..."
                        value={webhookDraft}
                        onChange={(e) => setWebhookDraft(e.target.value)}
                      />
                    </label>
                    <label className="field-label" htmlFor="parent-email-input">
                      Parent Email
                      <input
                        id="parent-email-input"
                        type="email"
                        className="text-input"
                        placeholder="parent@example.com"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                      />
                    </label>
                    <label className="field-label" htmlFor="parent-new-pin-input">
                      Change Parent PIN (leave blank to keep current)
                      <input
                        id="parent-new-pin-input"
                        type="password"
                        inputMode="numeric"
                        className="text-input"
                        placeholder="New PIN"
                        value={newPinDraft}
                        onChange={(e) => setNewPinDraft(e.target.value)}
                      />
                    </label>
                    <button type="submit" id="save-parent-config-btn" className="primary-btn">
                      Save Parent Settings
                    </button>
                  </form>

                  <div className="setting-box">
                    <div className="inbox-header-row">
                      <h3>Saved Bugs &amp; Ideas Inbox ({reports.length})</h3>
                      {reports.length > 0 && (
                        <button
                          type="button"
                          id="clear-inbox-btn"
                          className="danger-outline-btn"
                          onClick={() => {
                            clearFeedbackReports();
                            setReports([]);
                            flashBanner('Inbox cleared.');
                          }}
                        >
                          Clear All
                        </button>
                      )}
                    </div>
                    {reports.length === 0 ? (
                      <p className="muted-caption">No saved bug reports or ideas yet.</p>
                    ) : (
                      <div className="inbox-list">
                        {reports.map((r) => (
                          <div key={r.id} className="inbox-item">
                            <div className="inbox-item-top">
                              <span className={`inbox-tag ${r.kind}`}>{r.kind.toUpperCase()}</span>
                              <span className="inbox-date">
                                {new Date(r.createdAt).toLocaleString()}
                              </span>
                            </div>
                            {r.category && (
                              <div className="inbox-meta">
                                {r.category} • {r.activity}
                              </div>
                            )}
                            <p>{r.note}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="settings-version-footer" id="settings-version-footer">
          {GAME_NAME} v{APP_VERSION}
        </div>
      </div>
    </div>
  );
};
