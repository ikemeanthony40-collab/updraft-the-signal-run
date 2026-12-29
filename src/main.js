
import Phaser from 'phaser';
import {
    destroyBeaconVisual,
    stopBeaconTweens
} from './beacon-visuals.js';
import { combineFlightInput } from './flight-input.js';
import {
    getFrameLimit,
    setTextIfChanged
} from './game-performance.js';
import {
    getHomeControlInstructions,
    getViewportState,
    shouldShowRotateOverlay
} from './responsive-layout.js';
import {
    beginBoostPointer,
    beginJoystickPointer,
    createMobileFlightInputState,
    releaseBoostPointer,
    releaseJoystickPointer,
    resetMobileFlightInputState,
    setJoystickDirection
} from './mobile-flight-input.js';
import { createFlightVisibilityController } from './flight-visibility.js';
import {
    composeResultsActions,
    createEndGameButtons,
    createPauseMenuActions
} from './results-actions.js';
import {
    createPilotProfile,
    createProfileCollection,
    getPilotProfile,
    loadProfileCollection
} from './pilot-profiles.js';
import { commitChampionshipResult } from './championship-records.js';
import { COMPETITOR_IDS } from './competitor-identity.js';
import { resetProfileRecords } from './profile-reset.js';
import {
    addDecorativeTween,
    prefersReducedMotion
} from './motion-preferences.js';
import {
    createHomeModeSelection,
    getCompetitionStartStageIndex,
    launchHomeSelection
} from './home-mode-selection.js';
import './style.css';

// =====================================================
// STAGE CONFIGURATION
// =====================================================

const STAGES = [
    { name: 'First Contact', beacons: 10, points: 100, difficulty: 1.00, beaconColor: 0x48eaff },
    { name: 'Rising Winds', beacons: 15, points: 150, difficulty: 1.10, beaconColor: 0xffb347 },
    { name: 'Storm Frontier', beacons: 20, points: 200, difficulty: 1.20, beaconColor: 0x42e58a },
    { name: 'Sky Dominion', beacons: 25, points: 250, difficulty: 1.30, beaconColor: 0xff65c8 },
    { name: 'Final Signal', beacons: 30, points: 300, difficulty: 1.40, beaconColor: 0xa77aff },
    { name: 'Cloud Breaker', beacons: 35, points: 350, difficulty: 1.50, beaconColor: 0xff654f },
    { name: 'Celestial Rush', beacons: 40, points: 400, difficulty: 1.60, beaconColor: 0x55cfff },
    { name: 'Storm Conqueror', beacons: 45, points: 450, difficulty: 1.70, beaconColor: 0xffe45c },
    { name: 'Beyond the Horizon', beacons: 50, points: 500, difficulty: 1.80, beaconColor: 0xa5ff55 },
    { name: 'Ultimate Updraft', beacons: 55, points: 550, difficulty: 1.90, beaconColor: 0xffffff }
];

const STORAGE_KEY = 'updraft_signal_run_profiles_v1';
let startupReadyCallback = null;

function colourToCSS(colour) {
    return '#' + colour.toString(16).padStart(6, '0');
}

class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    create() {
        const { width, height } = this.scale;
        const appRoot = document.getElementById('app');
        this.reducedMotion = prefersReducedMotion(window);
        const hasCoarsePointer = window.matchMedia &&
            window.matchMedia('(pointer: coarse)').matches;

        this.mobileDevice = Boolean(
            hasCoarsePointer || navigator.maxTouchPoints > 0 || 'ontouchstart' in window
        );

        if (appRoot) {
            appRoot.classList.toggle('touch-device', this.mobileDevice);
        }

        this.cameras.main.setBackgroundColor('#07182b');

        this.beacons = [];
        this.competitors = [];
        this.audioContext = null;

        this.gameStarted = false;
        this.stageEnding = false;
        this.navigationOpen = false;
        this.windowFocused = true;

        this.flightMode = 'automated';
        this.currentStageIndex = 0;
        this.selectedStageIndex = 0;

        this.playerName = 'PILOT';
        this.lastSelection = 'championship';

        this.stageTransitionTimer = null;

        this.profiles = this.loadProfiles();

        this.competition = null;
        this.competitionSaved = false;

        this.createStars(width, height);
        this.createMountains(width, height);
        this.createClouds(width, height);
        this.createIslands(width, height);
        this.createParticles(width, height);
        this.createWindCurrents(width, height);

        this.createCompetitors(width, height);
        this.createTitle(width);
        this.createHUD();
        this.createNavigationButton();

        if (!this.reducedMotion) {
            this.particleTimer = this.time.addEvent({
                delay: 700,
                loop: true,
                callback: () => this.createParticle(width, height)
            });
        }

        this.cursors = this.input.keyboard.createCursorKeys();


        this.keys = this.input.keyboard.addKeys({
            W: Phaser.Input.Keyboard.KeyCodes.W,
            A: Phaser.Input.Keyboard.KeyCodes.A,
            S: Phaser.Input.Keyboard.KeyCodes.S,
            D: Phaser.Input.Keyboard.KeyCodes.D,
            BOOST: Phaser.Input.Keyboard.KeyCodes.SHIFT
        }, false);

        this.flightInputState = {};
        this.flightInputResult = {
            horizontal: 0,
            vertical: 0,
            boostRequested: false
        };


        this.input.once('pointerdown', () => this.unlockAudio());

        this.input.keyboard.on('keydown', () => {
            this.unlockAudio();
        });

        this.createSetupOverlay();
        this.updateFrameRateLimit();

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.resetMobileInput();
            if (this.uiRoot) this.uiRoot.remove();
            if (this.mobileControls) this.mobileControls.remove();
            if (this.rotateOverlay) this.rotateOverlay.remove();
            if (this.mobilePointerMoveHandler) {
                window.removeEventListener(
                    'pointermove',
                    this.mobilePointerMoveHandler
                );
            }
            if (this.mobilePointerEndHandler) {
                window.removeEventListener(
                    'pointerup',
                    this.mobilePointerEndHandler
                );
                window.removeEventListener(
                    'pointercancel',
                    this.mobilePointerEndHandler
                );
            }
            this.visibilityPauseController?.destroy();
            if (this.viewportChangeHandler) {
                this.scale.off('resize', this.viewportChangeHandler);

                if (this.portraitMediaQuery &&
                    this.portraitMediaQuery.removeEventListener) {
                    this.portraitMediaQuery.removeEventListener(
                        'change',
                        this.viewportChangeHandler
                    );
                } else if (this.portraitMediaQuery &&
                    this.portraitMediaQuery.removeListener) {
                    this.portraitMediaQuery.removeListener(
                        this.viewportChangeHandler
                    );
                }
            }
            if (appRoot) appRoot.classList.remove('touch-device');
        });

        if (startupReadyCallback) {
            const onReady = startupReadyCallback;
            startupReadyCallback = null;
            onReady();
        }
    }

    // =================================================
    // STORAGE AND PILOT PROFILES
    // =================================================

    loadProfiles() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return loadProfileCollection(saved);
        } catch (error) {
            console.warn('Could not load pilot records:', error);
            return createProfileCollection();
        }
    }

    saveProfiles() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(this.profiles)
            );

            return true;
        } catch (error) {
            console.error('Could not save pilot records:', error);
            return false;
        }
    }

    getOrCreateProfile(name) {
        return createPilotProfile(this.profiles, name);
    }

    getProfile(name) {
        return getPilotProfile(this.profiles, name);
    }

    resetAllRecords() {
        const confirmed = window.confirm(
            'RESET ALL RECORDS?\n\n' +
            'This will permanently erase every saved pilot profile, ' +
            'competition result, AI record and trophy from this browser.\n\n' +
            'This action cannot be undone.'
        );

        if (!confirmed) return;

        resetProfileRecords(
            () => localStorage.removeItem(STORAGE_KEY),
            (message, error) => {
                console.warn('Could not clear saved records:', error);
                window.alert(message);
            },
            message => {
                this.profiles = createProfileCollection();
                this.renderSetupOverlay();
                window.alert(message);
            }
        );
    }

    updateProfileDisplay(name, container) {
        if (!container) return;

        const profile = this.getProfile(name);

        if (!name.trim() || !profile) {
            container.textContent =
                'New pilot: your records will be saved automatically.';
            return;
        }

        container.textContent =
            'SAVED PILOT RECORD\n' +
            'Competitions: ' + profile.competitions +
            ' | Points: ' + profile.totalPoints +
            ' | Stage wins: ' + profile.totalStageWins +
            ' | Trophies: ' + profile.trophies;
    }


    showPilotProfile(name) {
        const pilotName = name.trim();
        const profile = this.getProfile(pilotName);

        this.uiRoot.replaceChildren();

        const panel = this.createPanel();

        const title = document.createElement('h2');
        title.textContent = 'PILOT PROFILE';
        title.style.cssText =
            'color:#73eaff;margin:0 0 14px;font-size:23px;';

        const details = document.createElement('pre');

        details.style.cssText = `
        white-space:pre-wrap;
        font-family:Arial,sans-serif;
        color:#e0f4ff;
        font-size:12px;
        line-height:1.7;
        text-align:left;
    `;

        const lines = [];

        if (!pilotName || !profile) {
            lines.push(
                'NO SAVED PROFILE FOUND.',
                '',
                'Enter a pilot name that has previously completed a competition.'
            );
        } else {
            const competitions = profile.competitionsHistory || [];
            const stageHistory = profile.history || [];
            const ai = profile.aiTotals || {};

            const formatDate = date => {
                if (!date) return 'Date unavailable';
                return new Date(date).toLocaleString();
            };

            const orbit = ai['ORBIT-7'] || {};
            const verdant = ai['VERDANT-9'] || {};

            lines.push(
                'PILOT: ' + profile.name,
                '',
                ...(profile.identityWarning ? [
                    'LEGACY RECORD NOTICE',
                    'Some older records may combine this pilot with an AI rival ' +
                    'using the same callsign. Historical totals are preserved; ' +
                    'new results use separate competitor identities.',
                    ''
                ] : []),
                'CAREER STATISTICS',
                'Competitions: ' + (profile.competitions || 0),
                'Total points: ' + (profile.totalPoints || 0),
                'Total beacons: ' + (profile.totalBeacons || 0),
                'Stage victories: ' + (profile.totalStageWins || 0),
                'Trophies: ' + (profile.trophies || 0),
                'Championship titles: ' + (profile.championshipTitles || 0),
                'Second places: ' + (profile.secondPlaces || 0),
                'Third places: ' + (profile.thirdPlaces || 0),
                'Highest score: ' + (profile.highestScore || 0),
                '',
                'RIVAL RECORDS',
                'ORBIT-7',
                'Points: ' + (orbit.points || 0),
                'Beacons: ' + (orbit.beacons || 0),
                'Wins: ' + (orbit.wins || 0),
                '',
                'VERDANT-9',
                'Points: ' + (verdant.points || 0),
                'Beacons: ' + (verdant.beacons || 0),
                'Wins: ' + (verdant.wins || 0),
                '',
                'COMPETITION HISTORY',
                ''
            );

            if (competitions.length) {
                competitions.slice().reverse().slice(0, 10)
                    .forEach((item, index) => {
                        lines.push(
                            (index + 1) + '. ' + formatDate(item.date),
                            'Mode: ' + item.mode,
                            'Final position: ' + item.finalPosition,
                            'Points: ' + item.points,
                            'Beacons: ' + item.beacons,
                            'Stage wins: ' + item.stageWins,
                            'Stages completed: ' + item.completedStages,
                            ''
                        );
                    });
            } else {
                lines.push('No completed competition records found.', '');
            }

            lines.push('RECENT STAGE RESULTS', '');

            if (stageHistory.length) {
                stageHistory.slice(-10).reverse().forEach(item => {
                    lines.push(
                        'Stage ' + item.stage + ' — ' + item.stageName,
                        'Winner: ' + (item.winners || []).join(', '),
                        'Date: ' + formatDate(item.date),
                        ''
                    );
                });
            } else {
                lines.push('No stage records found.');
            }
        }

        details.textContent = lines.join('\n');

        const backButton = this.makeButton(
            'BACK TO HOME',
            () => {
                this.renderSetupOverlay();
                this.uiRoot.style.display = 'flex';
            }
        );

        backButton.style.background =
            'linear-gradient(90deg,#475569,#26384c)';

        panel.append(title, details, backButton);

        this.uiRoot.appendChild(panel);
        this.uiRoot.style.display = 'flex';
    }


    // =================================================
    // AUDIO
    // =================================================

    unlockAudio() {
        if (this.audioContext) {
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            return;
        }

        try {
            const AudioContextClass =
                window.AudioContext || window.webkitAudioContext;

            if (!AudioContextClass) return;

            this.audioContext = new AudioContextClass();
            this.audioContext.resume();
        } catch (error) {
            console.warn('Audio unavailable:', error);
        }
    }

    playCollectionSound(competitor) {
        if (!this.audioContext) return;

        try {
            const context = this.audioContext;
            const now = context.currentTime;

            let startFrequency = 420;
            let endFrequency = 115;
            let firstChime = 660;
            let secondChime = 880;

            if (competitor === this.rivalOne) {
                startFrequency = 500;
                endFrequency = 150;
                firstChime = 520;
                secondChime = 700;
            } else if (competitor === this.rivalTwo) {
                startFrequency = 360;
                endFrequency = 130;
                firstChime = 740;
                secondChime = 990;
            }

            const suction = context.createOscillator();
            const suctionVolume = context.createGain();

            suction.type = 'sawtooth';
            suction.frequency.setValueAtTime(startFrequency, now);
            suction.frequency.exponentialRampToValueAtTime(
                endFrequency,
                now + 0.32
            );

            suctionVolume.gain.setValueAtTime(0.0001, now);
            suctionVolume.gain.exponentialRampToValueAtTime(
                0.10,
                now + 0.04
            );
            suctionVolume.gain.exponentialRampToValueAtTime(
                0.0001,
                now + 0.35
            );

            suction.connect(suctionVolume);
            suctionVolume.connect(context.destination);

            suction.start(now);
            suction.stop(now + 0.36);

            const chime = context.createOscillator();
            const chimeVolume = context.createGain();

            chime.type = 'sine';
            chime.frequency.setValueAtTime(firstChime, now + 0.24);
            chime.frequency.setValueAtTime(secondChime, now + 0.39);

            chimeVolume.gain.setValueAtTime(0.0001, now);
            chimeVolume.gain.setValueAtTime(0.11, now + 0.25);
            chimeVolume.gain.exponentialRampToValueAtTime(
                0.0001,
                now + 0.72
            );

            chime.connect(chimeVolume);
            chimeVolume.connect(context.destination);

            chime.start(now + 0.24);
            chime.stop(now + 0.74);
        } catch (error) {
            console.warn('Collection sound unavailable:', error);
        }
    }

    // =================================================
    // NAVIGATION
    // =================================================

    createNavigationButton() {
        this.homeButton = this.add.text(
            this.scale.width - 25,
            this.mobileDevice ? 116 : 112,
            'MENU',
            {
                fontFamily: 'Arial',
                fontSize: this.mobileDevice ? '15px' : '13px',
                fontStyle: 'bold',
                color: '#8eeeff',
                backgroundColor: '#123d59',
                padding: this.mobileDevice
                    ? { x: 16, y: 11 }
                    : { x: 13, y: 9 }
            }
        )
            .setOrigin(1, 0)
            .setDepth(50)
            .setInteractive({ useHandCursor: true });

        this.homeButton.on('pointerover', () => {
            this.homeButton.setColor('#ffffff');
            this.homeButton.setBackgroundColor('#087a9d');
        });

        this.homeButton.on('pointerout', () => {
            this.homeButton.setColor('#8eeeff');
            this.homeButton.setBackgroundColor('#123d59');
        });

        this.homeButton.on('pointerdown', () => {
            if (!this.gameStarted || this.stageEnding) return;
            this.openNavigationMenu();
        });
    }


    openNavigationMenu() {
        if (this.navigationOpen) return;

        this.navigationOpen = true;
        this.gameStarted = false;
        this.updateFrameRateLimit();
        this.setMobileControlsActive(false);

        // Pause the Phaser scene, including its tweens and timers.
        this.scene.pause();

        this.showResultsOverlay(
            'FLIGHT PAUSED',
            'Your flight has been paused.\n\n' +
            'Your current scores and collected beacons are preserved.',
            createPauseMenuActions({
                continueFlight: () => {
                    this.navigationOpen = false;
                    this.uiRoot.style.display = 'none';
                    this.gameStarted = true;
                    this.updateFrameRateLimit();
                    this.setMobileControlsActive(true);

                    // Resume the Phaser scene.
                    this.scene.resume();
                },
                endGame: () => {
                    this.navigationOpen = false;

                    // Resume before ending the game.
                    this.scene.resume();

                    this.endGame();
                },
                home: () => {
                    this.navigationOpen = false;

                    // Resume before returning to the home screen.
                    this.scene.resume();

                    this.showStageSelection();
                }
            }),
            true
        );
    }


    // =================================================
    // SETUP INTERFACE
    // =================================================

    createSetupOverlay() {
        const parent =
            document.getElementById('app') ||
            this.game.canvas.parentElement;

        parent.style.position = 'relative';

        this.createMobileControls(parent);

        this.uiRoot = document.createElement('div');
        this.uiRoot.className = 'game-ui-root';

        this.uiRoot.style.cssText = `
            position:absolute;
            inset:0;
            z-index:100;
            display:flex;
            align-items:center;
            justify-content:center;
            box-sizing:border-box;
            background:rgba(3,12,27,0.98);
            font-family:Arial,sans-serif;
        `;

        parent.appendChild(this.uiRoot);

        this.renderSetupOverlay();
    }

    createMobileControls(parent) {
        this.mobileFlightInput = createMobileFlightInputState();

        this.mobileControls = document.createElement('div');
        this.mobileControls.className = 'mobile-controls';
        this.mobileControls.setAttribute('aria-label', 'Flight touch controls');
        this.mobileControls.hidden = true;

        this.mobileJoystick = document.createElement('div');
        this.mobileJoystick.className = 'mobile-joystick';
        this.mobileJoystick.setAttribute('role', 'group');
        this.mobileJoystick.setAttribute('aria-label', 'Directional flight joystick');

        const joystickRing = document.createElement('span');
        joystickRing.className = 'mobile-joystick-ring';

        this.mobileJoystickKnob = document.createElement('span');
        this.mobileJoystickKnob.className = 'mobile-joystick-knob';

        this.mobileJoystick.append(joystickRing, this.mobileJoystickKnob);

        const actionStack = document.createElement('div');
        actionStack.className = 'mobile-action-stack';

        this.mobilePauseButton = document.createElement('button');
        this.mobilePauseButton.type = 'button';
        this.mobilePauseButton.className = 'mobile-control-button mobile-pause-button';
        this.mobilePauseButton.textContent = 'PAUSE';
        this.mobilePauseButton.setAttribute('aria-label', 'Pause flight');

        this.mobileBoostButton = document.createElement('button');
        this.mobileBoostButton.type = 'button';
        this.mobileBoostButton.className = 'mobile-control-button mobile-boost-button';
        this.mobileBoostButton.textContent = 'BOOST';
        this.mobileBoostButton.setAttribute('aria-label', 'Hold to boost');
        this.mobileBoostButton.setAttribute('aria-pressed', 'false');

        actionStack.append(this.mobilePauseButton, this.mobileBoostButton);
        this.mobileControls.append(this.mobileJoystick, actionStack);

        this.rotateOverlay = document.createElement('div');
        this.rotateOverlay.className = 'rotate-overlay';
        this.rotateOverlay.setAttribute('aria-hidden', 'true');

        const rotateCard = document.createElement('div');
        rotateCard.className = 'rotate-card';

        const rotateTitle = document.createElement('strong');
        rotateTitle.textContent = 'ROTATE YOUR DEVICE';

        const rotateMessage = document.createElement('span');
        rotateMessage.textContent = 'UPDRAFT is designed for landscape flight.';

        this.rotatePauseButton = document.createElement('button');
        this.rotatePauseButton.type = 'button';
        this.rotatePauseButton.className = 'rotate-pause-button';
        this.rotatePauseButton.textContent = 'PAUSE FLIGHT';

        this.rotatePauseButton.addEventListener('click', event => {
            event.preventDefault();

            if (this.isMobileFlightControlEnabled()) {
                this.openNavigationMenu();
            }
        });

        rotateCard.append(rotateTitle, rotateMessage, this.rotatePauseButton);
        this.rotateOverlay.appendChild(rotateCard);

        parent.append(this.mobileControls, this.rotateOverlay);

        this.portraitMediaQuery = window.matchMedia
            ? window.matchMedia('(orientation: portrait)')
            : null;
        this.viewportChangeHandler = () => this.updateOrientationOverlay();
        this.scale.on('resize', this.viewportChangeHandler);

        if (this.portraitMediaQuery &&
            this.portraitMediaQuery.addEventListener) {
            this.portraitMediaQuery.addEventListener(
                'change',
                this.viewportChangeHandler
            );
        } else if (this.portraitMediaQuery &&
            this.portraitMediaQuery.addListener) {
            this.portraitMediaQuery.addListener(this.viewportChangeHandler);
        }

        this.updateOrientationOverlay();

        this.mobilePointerMoveHandler = event => {
            if (event.pointerId !== this.mobileFlightInput.joystickPointerId) return;

            event.preventDefault();
            this.updateMobileJoystick(event);
        };

        this.mobilePointerEndHandler = event => {
            const joystickReleased = releaseJoystickPointer(
                this.mobileFlightInput,
                event.pointerId
            );
            const boostReleased = releaseBoostPointer(
                this.mobileFlightInput,
                event.pointerId
            );

            if (!joystickReleased && !boostReleased) return;

            event.preventDefault();

            if (joystickReleased) this.resetMobileJoystickVisual();
            if (boostReleased) this.updateMobileBoostButton();
        };

        window.addEventListener(
            'pointermove',
            this.mobilePointerMoveHandler,
            { passive: false }
        );
        window.addEventListener(
            'pointerup',
            this.mobilePointerEndHandler,
            { passive: false }
        );
        window.addEventListener(
            'pointercancel',
            this.mobilePointerEndHandler,
            { passive: false }
        );

        this.mobileJoystick.addEventListener('pointerdown', event => {
            if (!this.isMobileFlightControlEnabled()) return;
            if (!beginJoystickPointer(this.mobileFlightInput, event.pointerId)) return;

            event.preventDefault();
            this.mobileJoystick.classList.add('is-active');

            try {
                this.mobileJoystick.setPointerCapture(event.pointerId);
            } catch (error) {
                // Window handlers keep tracking this pointer if capture fails.
            }

            this.updateMobileJoystick(event);
        });

        this.mobileJoystick.addEventListener(
            'lostpointercapture',
            this.mobilePointerEndHandler
        );

        this.mobileBoostButton.addEventListener('pointerdown', event => {
            if (!this.isMobileFlightControlEnabled()) return;
            if (!beginBoostPointer(this.mobileFlightInput, event.pointerId)) return;

            event.preventDefault();
            this.updateMobileBoostButton();

            try {
                this.mobileBoostButton.setPointerCapture(event.pointerId);
            } catch (error) {
                // Window handlers still release this pointer if capture fails.
            }
        });

        this.mobileBoostButton.addEventListener(
            'lostpointercapture',
            this.mobilePointerEndHandler
        );

        this.mobilePauseButton.addEventListener('click', event => {
            event.preventDefault();

            if (this.isMobileFlightControlEnabled()) {
                this.openNavigationMenu();
            }
        });

        this.visibilityPauseController?.destroy();
        this.visibilityPauseController = createFlightVisibilityController({
            documentObject: document,
            windowObject: window,
            isFlightActive: () =>
                this.gameStarted && !this.stageEnding && !this.navigationOpen,
            resetInput: () => this.resetFlightInput(),
            pauseFlight: () => {
                this.scene.pause();
                this.updateFrameRateLimit();
            },
            resumeFlight: () => {
                this.scene.resume();
                this.updateFrameRateLimit();
            },
            onFocusChange: focused => {
                this.windowFocused = focused;
                this.updateFrameRateLimit();
            }
        });
    }

    isMobileFlightControlEnabled() {
        return this.gameStarted && !this.stageEnding && !this.navigationOpen;
    }

    updateFrameRateLimit() {
        const loop = this.game && this.game.loop;
        if (!loop || typeof loop.setFPSLimit !== 'function') return;

        const frameLimit = getFrameLimit(
            this.gameStarted && !this.stageEnding,
            this.windowFocused
        );

        if (loop.fpsLimit !== frameLimit) {
            loop.setFPSLimit(frameLimit);
        }
    }

    setMobileControlsActive(active) {
        const visible = this.mobileDevice && active;

        this.mobileControls.hidden = !visible;
        this.rotateOverlay.classList.toggle('is-active', visible);
        this.updateOrientationOverlay();

        if (!visible) this.resetMobileInput();
    }

    updateOrientationOverlay() {
        if (!this.rotateOverlay) return;

        const viewport = getViewportState(
            window,
            document,
            this.portraitMediaQuery
        );
        const shouldShow = shouldShowRotateOverlay({
            isTouchDevice: this.mobileDevice,
            isFlightActive: Boolean(
                this.mobileControls && !this.mobileControls.hidden &&
                this.rotateOverlay.classList.contains('is-active')
            ),
            orientation: viewport.orientation
        });

        this.rotateOverlay.classList.toggle('is-portrait', shouldShow);
        this.rotateOverlay.setAttribute('aria-hidden', String(!shouldShow));
    }

    updateMobileJoystick(event) {
        const bounds = this.mobileJoystick.getBoundingClientRect();
        const radius = Math.min(46, bounds.width * 0.34);
        const offsetX = event.clientX - (bounds.left + bounds.width / 2);
        const offsetY = event.clientY - (bounds.top + bounds.height / 2);
        const distance = Math.hypot(offsetX, offsetY);
        const scale = distance > radius ? radius / distance : 1;
        const clampedX = offsetX * scale;
        const clampedY = offsetY * scale;

        if (!setJoystickDirection(
            this.mobileFlightInput,
            event.pointerId,
            clampedX / radius,
            clampedY / radius
        )) return;

        this.mobileJoystickKnob.style.transform =
            'translate(calc(-50% + ' + clampedX + 'px), calc(-50% + ' +
            clampedY + 'px))';
    }

    resetMobileJoystickVisual() {
        this.mobileJoystick.classList.remove('is-active');
        this.mobileJoystickKnob.style.transform = 'translate(-50%, -50%)';
    }

    updateMobileBoostButton() {
        const pressed = this.mobileFlightInput.boostPointers.size > 0;

        this.mobileBoostButton.classList.toggle('is-active', pressed);
        this.mobileBoostButton.setAttribute('aria-pressed', String(pressed));
    }

    resetMobileInput() {
        if (!this.mobileFlightInput) return;

        const joystickPointerId = this.mobileFlightInput.joystickPointerId;
        const boostPointerIds = [...this.mobileFlightInput.boostPointers];

        resetMobileFlightInputState(this.mobileFlightInput);
        this.resetMobileJoystickVisual();
        this.updateMobileBoostButton();

        this.releaseMobilePointerCapture(this.mobileJoystick, joystickPointerId);
        boostPointerIds.forEach(pointerId => {
            this.releaseMobilePointerCapture(this.mobileBoostButton, pointerId);
        });
    }

    resetFlightInput() {
        this.resetMobileInput();
        this.input.keyboard.resetKeys();

        if (this.flightInputState) {
            this.flightInputState.left = false;
            this.flightInputState.right = false;
            this.flightInputState.up = false;
            this.flightInputState.down = false;
            this.flightInputState.keyboardBoost = false;
            this.flightInputState.touchBoost = false;
            this.flightInputState.joystickX = 0;
            this.flightInputState.joystickY = 0;
        }

        if (this.flightInputResult) {
            this.flightInputResult.horizontal = 0;
            this.flightInputResult.vertical = 0;
            this.flightInputResult.boostRequested = false;
        }

        this.boostActive = false;
    }

    releaseMobilePointerCapture(element, pointerId) {
        if (
            pointerId === null ||
            !element ||
            typeof element.releasePointerCapture !== 'function'
        ) return;

        try {
            if (
                typeof element.hasPointerCapture !== 'function' ||
                element.hasPointerCapture(pointerId)
            ) {
                element.releasePointerCapture(pointerId);
            }
        } catch (error) {
            // A pointer may already have been released by the browser.
        }
    }

    createPanel() {
        const panel = document.createElement('div');
        panel.classList.add('game-panel');

        panel.style.cssText = `
            width:min(460px,100%);
            max-height:95%;
            overflow-y:auto;
            box-sizing:border-box;
            padding:25px;
            border:1px solid rgba(89,218,255,0.55);
            border-radius:18px;
            background:linear-gradient(145deg,#102d49,#071626);
            box-shadow:0 0 35px rgba(20,190,255,0.18);
            color:#eafaff;
            text-align:center;
        `;

        return panel;
    }

    makeButton(label, callback) {
        const button = document.createElement('button');

        button.textContent = label;

        button.style.cssText = `
            width:100%;
            padding:13px 16px;
            margin-top:11px;
            border:1px solid #65e8ff;
            border-radius:9px;
            background:linear-gradient(90deg,#087a9d,#07516f);
            color:white;
            font-size:13px;
            font-weight:bold;
            letter-spacing:1px;
            cursor:pointer;
        `;

        button.addEventListener('click', callback);

        return button;
    }


    renderSetupOverlay() {
        this.uiRoot.replaceChildren();

        const panel = this.createPanel();
        panel.classList.add('home-panel');
        panel.style.position = 'relative';
        panel.style.isolation = 'isolate';
        panel.style.background =
            'linear-gradient(145deg, #eaf7fc, #dceef7)';

        const environmentLayer = document.createElement('div');
        environmentLayer.className = 'home-environment-watermark';
        environmentLayer.style.cssText = `
            position:absolute;
            inset:0;
            z-index:0;
            pointer-events:none;
            border-radius:inherit;
            background-position:center;
            background-size:100% 100%;
            background-repeat:no-repeat;
        `;
        panel.style.width = 'min(760px, 100%)';
        panel.style.maxHeight = '95%';
        panel.style.padding = '25px';

        this.homeActivity = this.homeActivity || 'competition';
        const homeModeSelection = createHomeModeSelection(
            this.homeActivity,
            this.flightMode
        );

        const title = document.createElement('h2');
        title.textContent = 'UPDRAFT: THE SIGNAL RUN';
        title.className = 'home-title';

        const description = document.createElement('p');
        description.textContent =
            'Choose your pilot, prepare your saucer and take control of the skies.';
        description.className = 'home-description';

        const columns = document.createElement('div');
        columns.className = 'home-columns';

        // LEFT COLUMN: PILOT IDENTITY AND CAREER
        const pilotCard = document.createElement('section');
        pilotCard.className = 'home-card pilot-card';

        const pilotHeading = document.createElement('h3');
        pilotHeading.textContent = 'PILOT IDENTITY';

        const nameLabel = document.createElement('label');
        nameLabel.textContent = 'PILOT NAME';
        nameLabel.className = 'home-label';
        nameLabel.htmlFor = 'pilot-name';

        const nameInput = document.createElement('input');
        nameInput.id = 'pilot-name';
        nameInput.type = 'text';
        nameInput.maxLength = 16;
        nameInput.placeholder = 'Enter your pilot name';
        nameInput.value = this.playerName || 'PILOT';
        nameInput.className = 'home-input';

        const profileInfo = document.createElement('p');
        profileInfo.className = 'home-profile-info';

        this.updateProfileDisplay(nameInput.value, profileInfo);

        nameInput.addEventListener('input', () => {
            this.updateProfileDisplay(nameInput.value, profileInfo);
        });

        const profileButton = this.makeButton(
            'VIEW PILOT PROFILE',
            () => this.showPilotProfile(nameInput.value)
        );

        profileButton.classList.add('home-secondary-button');

        const pilotWatermark = document.createElement('div');
        pilotWatermark.className = 'saucer-watermark player-watermark';
        pilotWatermark.textContent = '\u25C9';

        pilotCard.append(
            pilotWatermark,
            pilotHeading,
            nameLabel,
            nameInput,
            profileInfo,
            profileButton
        );

        // RIGHT COLUMN: COMPETITION AND PRACTICE
        const activityCard = document.createElement('section');
        activityCard.className = 'home-card activity-card';

        const activityHeading = document.createElement('h3');
        activityHeading.textContent = 'FLIGHT PREPARATION';

        const activityDescription = document.createElement('p');
        activityDescription.className = 'home-activity-description';

        const activityButtons = document.createElement('div');
        activityButtons.className = 'home-activity-buttons';
        activityButtons.setAttribute('role', 'group');
        activityButtons.setAttribute('aria-label', 'Flight activity');

        const championshipButton = this.makeButton(
            'CHAMPIONSHIP',
            () => selectActivity('competition')
        );

        const practiceButton = this.makeButton(
            'PRACTICE MODE',
            () => selectActivity('practice')
        );

        championshipButton.classList.add('home-activity-button');
        practiceButton.classList.add('home-activity-button');

        activityButtons.append(
            championshipButton,
            practiceButton
        );

        const modeLabel = document.createElement('p');
        modeLabel.textContent = 'COMPETITION FORMAT';
        modeLabel.className = 'home-label';
        modeLabel.id = 'home-format-label';

        const formatSelector = document.createElement('div');
        formatSelector.className = 'home-format-selector';
        formatSelector.setAttribute('role', 'group');
        formatSelector.setAttribute('aria-labelledby', modeLabel.id);

        const formatButtons = document.createElement('div');
        formatButtons.className = 'home-format-buttons';

        const createFormatButton = (label, description, flightMode) => {
            const button = this.makeButton(
                label,
                () => selectFlightMode(flightMode)
            );
            const hint = document.createElement('span');

            button.classList.add('home-format-button');
            button.setAttribute('aria-label', `${label}. ${description}`);
            hint.className = 'home-format-hint';
            hint.textContent = description;
            button.appendChild(hint);

            return button;
        };

        const automatedButton = createFormatButton(
            'AUTOMATED',
            'Sequential stages.',
            'automated'
        );
        const manualButton = createFormatButton(
            'MANUAL',
            'Choose your stages.',
            'manual'
        );

        formatButtons.append(automatedButton, manualButton);
        formatSelector.append(modeLabel, formatButtons);

        const stageLabel = document.createElement('label');
        stageLabel.textContent = 'SELECT STARTING STAGE';
        stageLabel.className = 'home-label';

        const stageSelect = document.createElement('select');
        stageSelect.className = 'home-input';

        STAGES.forEach((stage, index) => {
            const option = document.createElement('option');
            option.value = String(index);
            option.textContent =
                'STAGE ' + (index + 1) + ' — ' + stage.name;

            stageSelect.appendChild(option);
        });

        stageSelect.value = String(this.selectedStageIndex);

        const rivalWatermark = document.createElement('div');
        rivalWatermark.className = 'saucer-watermark orbit-watermark';
        rivalWatermark.textContent = '\u25C9';

        const rivalTwoWatermark = document.createElement('div');
        rivalTwoWatermark.className = 'saucer-watermark verdant-watermark';
        rivalTwoWatermark.textContent = '\u25C9';

        activityCard.append(
            rivalWatermark,
            rivalTwoWatermark,
            activityHeading,
            activityButtons,
            activityDescription,
            formatSelector,
            stageLabel,
            stageSelect
        );

        columns.append(pilotCard, activityCard);

        // BOTTOM ACTIONS
        const controls = document.createElement('div');
        controls.className = 'home-controls';
        controls.setAttribute('role', 'group');
        controls.setAttribute('aria-label', 'Flight control instructions');
        getHomeControlInstructions(this.mobileDevice).forEach(instruction => {
            const item = document.createElement('span');
            item.className = 'home-control-item';
            item.textContent = instruction;
            controls.appendChild(item);
        });

        const actionRow = document.createElement('div');
        actionRow.className = 'home-action-row';

        const startButton = this.makeButton(
            'START FLIGHT',
            () => {
                const launch = homeModeSelection.getLaunchSelection(
                    stageSelect.value
                );

                this.selectedStageIndex = launch.selectedStageIndex;
                launchHomeSelection(launch, {
                    startChampionship: (flightMode) => {
                        this.flightMode = flightMode;
                        this.beginGame(nameInput.value);
                    },
                    startPractice: () => this.beginPractice(nameInput.value)
                });
            }
        );

        startButton.classList.add('home-start-button');

        const resetButton = this.makeButton(
            'RESET ALL RECORDS',
            () => this.resetAllRecords()
        );

        resetButton.classList.add('home-reset-button');

        actionRow.append(startButton, resetButton);

        [title, description, columns, controls, actionRow].forEach(element => {
            element.style.position = 'relative';
            element.style.zIndex = '1';
        });

        panel.append(
            environmentLayer,
            title,
            description,
            columns,
            controls,
            actionRow
        );

        this.uiRoot.appendChild(panel);

        this.time.delayedCall(100, () => {
            const renderer = this.game.renderer;

            if (!renderer || typeof renderer.snapshot !== 'function') {
                return;
            }

            const titleObjects = this.children.list.filter(object =>
                object.type === 'Text' &&
                (
                    object.text === 'UPDRAFT: THE SIGNAL RUN' ||
                    object.text === 'THE SKY IS CALLING'
                )
            );

            const hiddenForSnapshot = [
                this.homeButton,
                this.stageText,
                this.scoreText,
                this.leaderboardPanel,
                this.messageText,
                this.boostPanel,
                this.boostLabel,
                this.boostBarBackground,
                this.boostBar,
                this.navigationPanel,
                this.navigationLabel,
                this.navigationDetail,
                ...(this.windLabelTexts || []),
                ...titleObjects
            ].filter(Boolean);

            const previousVisibility = hiddenForSnapshot.map(
                object => object.visible
            );

            hiddenForSnapshot.forEach(object => {
                object.setVisible(false);
            });

            renderer.snapshot((image) => {
                hiddenForSnapshot.forEach((object, index) => {
                    if (object && object.active) {
                        object.setVisible(previousVisibility[index]);
                    }
                });

                if (!image || !image.src || !environmentLayer.isConnected) {
                    return;
                }

                environmentLayer.style.backgroundImage = `
                    linear-gradient(
                        rgba(255,255,255,0.40),
                        rgba(255,255,255,0.40)
                    ),
                    url("${image.src}")
                `;
            }, 'image/png');
        });
        this.uiNameInput = nameInput;
        this.uiStageSelect = stageSelect;

        const selectActivity = (activity) => {
            const state = homeModeSelection.selectActivity(activity);
            this.homeActivity = state.activity;
            updateHomeControls();
        };

        const selectFlightMode = (flightMode) => {
            const state = homeModeSelection.selectFormat(flightMode);
            this.flightMode = state.flightMode;
            updateHomeControls();
        };

        const updateHomeControls = () => {
            const state = homeModeSelection.getState();
            const isPractice = state.activity === 'practice';

            championshipButton.classList.toggle(
                'home-selected',
                state.activitySelected.competition
            );
            championshipButton.setAttribute(
                'aria-pressed',
                String(state.activitySelected.competition)
            );

            practiceButton.classList.toggle(
                'home-selected',
                state.activitySelected.practice
            );
            practiceButton.setAttribute(
                'aria-pressed',
                String(state.activitySelected.practice)
            );

            activityDescription.textContent = isPractice
                ? 'Train on any stage; practice never changes official records, trophies or championship totals.'
                : 'Compete for stage victories, championship titles and permanent career records.';

            formatSelector.style.display =
                state.showFormatSelector ? 'grid' : 'none';
            formatSelector.setAttribute(
                'aria-hidden',
                String(!state.showFormatSelector)
            );

            automatedButton.classList.toggle(
                'home-selected',
                state.formatSelected.automated
            );
            automatedButton.setAttribute(
                'aria-pressed',
                String(state.formatSelected.automated)
            );
            manualButton.classList.toggle(
                'home-selected',
                state.formatSelected.manual
            );
            manualButton.setAttribute(
                'aria-pressed',
                String(state.formatSelected.manual)
            );

            stageLabel.style.display =
                state.showStageSelector
                    ? 'block'
                    : 'none';

            stageSelect.style.display =
                state.showStageSelector
                    ? 'block'
                    : 'none';
        };

        updateHomeControls();
    }


    // =================================================
    // RESULTS INTERFACE
    // =================================================

    showResultsOverlay(titleText, descriptionText, buttons, includeCancel = false) {
        this.uiRoot.replaceChildren();

        const panel = this.createPanel();

        const title = document.createElement('h2');
        title.textContent = titleText;
        title.style.cssText =
            'color:#73eaff;margin:0 0 14px;font-size:23px;';

        const description = document.createElement('pre');
        description.textContent = descriptionText;

        description.style.cssText = `
            white-space:pre-wrap;
            font-family:Arial,sans-serif;
            color:#e0f4ff;
            font-size:13px;
            line-height:1.7;
            text-align:left;
        `;

        panel.append(title, description);

        const resultsActions = composeResultsActions(buttons, includeCancel, {
            cancel: () => {
                this.navigationOpen = false;
                this.uiRoot.style.display = 'none';
                this.gameStarted = true;
                this.updateFrameRateLimit();
                this.setMobileControlsActive(true);
                this.scene.resume();
            },
            home: () => this.showStageSelection(),
            exit: () => window.location.reload()
        });

        resultsActions.forEach(item => {
            const button = this.makeButton(item.label, item.callback);

            if (
                item.navigationRole === 'cancel' ||
                item.navigationRole === 'home'
            ) {
                button.style.background =
                    'linear-gradient(90deg,#475569,#26384c)';
            }

            if (item.navigationRole === 'exit') {
                button.style.background =
                    'linear-gradient(90deg,#8b3030,#521c2b)';
                button.style.borderColor = '#ff8585';
            }

            panel.appendChild(button);
        });

        this.uiRoot.appendChild(panel);
        this.uiRoot.style.display = 'flex';
    }

    // =================================================
    // COMPETITION MANAGEMENT
    // =================================================

    beginGame(name) {
        this.unlockAudio();

        this.isPracticeMode = false;
        this.isPracticeReplay = false;

        this.playerName =
            name.trim().replace(/[<>]/g, '').slice(0, 16) || 'PILOT';

        this.competitionSaved = false;

        this.competition = {
            pilotName: this.playerName,
            mode: this.flightMode,
            startedAt: new Date().toISOString(),
            completedStages: [],
            stageWins: {
                [COMPETITOR_IDS.PLAYER]: 0,
                [COMPETITOR_IDS.ORBIT_7]: 0,
                [COMPETITOR_IDS.VERDANT_9]: 0
            },
            stageHistory: [],
            ended: false
        };

        this.competitors.forEach(competitor => {
            competitor.score = 0;
            competitor.collected = 0;
            competitor.stageScore = 0;
            competitor.stageCollected = 0;
            competitor.stageWins = 0;
            competitor.isCollecting = false;
        });

        this.player.competitorName = this.playerName;
        this.player.nameLabel.setText(this.playerName);

        this.navigationOpen = false;

        this.currentStageIndex = getCompetitionStartStageIndex(
            this.flightMode,
            this.selectedStageIndex
        );

        this.uiRoot.style.display = 'none';

        this.startStage(this.currentStageIndex);
    }

    beginPractice(name) {
        this.unlockAudio();

        this.isPracticeMode = true;
        this.isPracticeReplay = false;

        this.playerName =
            name.trim().replace(/[<>]/g, '').slice(0, 16) || 'PILOT';

        // Practice must never reset official career statistics.
        // Only temporary stage statistics are reset.
        this.competitors.forEach(competitor => {
            competitor.stageScore = 0;
            competitor.stageCollected = 0;
            competitor.isCollecting = false;
            competitor.velocityX = 0;
            competitor.velocityY = 0;
        });

        this.player.competitorName = this.playerName;
        this.player.nameLabel.setText(this.playerName);

        this.navigationOpen = false;

        this.currentStageIndex = Math.max(
            0,
            Math.min(
                STAGES.length - 1,
                Number(this.selectedStageIndex) || 0
            )
        );

        this.uiRoot.style.display = 'none';

        this.startStage(this.currentStageIndex);
    }

    cancelPendingTransition() {
        if (this.stageTransitionTimer) {
            this.stageTransitionTimer.remove(false);
            this.stageTransitionTimer = null;
        }
    }



    recordStageResult(stage, standings) {
        // Practice sessions must never create official stage records.
        if (this.isPracticeMode || this.isPracticeReplay) return;

        if (!this.competition) return;

        // A completed stage can only contribute once to
        // the official championship results.
        if (
            this.competition.completedStages.includes(
                this.currentStageIndex
            )
        ) {
            return;
        }

        const winningScore = standings[0].stageScore;

        const winners = standings.filter(
            competitor => competitor.stageScore === winningScore
        );

        // Keep stage victories temporary until the championship
        // has been completed.
        winners.forEach(winner => {
            winner.stageWins++;

            this.competition.stageWins[winner.competitorId] =
                (this.competition.stageWins[winner.competitorId] || 0) + 1;
        });

        this.competition.completedStages.push(
            this.currentStageIndex
        );

        const result = {
            stage: this.currentStageIndex + 1,
            stageName: stage.name,
            winners: winners.map(
                winner => winner.competitorName
            ),
            winnerIds: winners.map(winner => winner.competitorId),
            standings: standings.map(competitor => ({
                competitorId: competitor.competitorId,
                name: competitor.competitorName,
                points: competitor.stageScore,
                beacons: competitor.stageCollected
            })),
            date: new Date().toISOString()
        };

        // Store the result temporarily in this competition.
        // Permanent profile updates happen only after
        // a complete championship.
        this.competition.stageHistory.push(result);
    }






    endCompetition() {
        // Practice must never save, discard or modify
        // official championship records.
        if (this.isPracticeMode || this.isPracticeReplay) {
            return [...this.competitors].sort((a, b) => {
                if (b.stageScore !== a.stageScore) {
                    return b.stageScore - a.stageScore;
                }

                return b.stageCollected - a.stageCollected;
            });
        }
        if (!this.competition || this.competitionSaved) {
            return;
        }

        const finalStandings = [...this.competitors].sort((a, b) => {
            if (b.stageWins !== a.stageWins) {
                return b.stageWins - a.stageWins;
            }

            if (b.score !== a.score) {
                return b.score - a.score;
            }

            return b.collected - a.collected;
        });

        const playerPosition = finalStandings.indexOf(this.player);

        // A championship is official only after all ten
        // distinct stages have been completed.
        const championshipComplete =
            this.competition.completedStages.length === STAGES.length;

        if (!championshipComplete) {
            // Discard incomplete competition results.
            // Do not modify or create a permanent pilot profile.
            this.competition.stageHistory = [];
            this.competition.ended = true;
            this.competitionSaved = true;

            return finalStandings;
        }

        // Keep the result available for a retry if persistent saving fails.
        const saveSucceeded = commitChampionshipResult(
            this,
            finalStandings,
            playerPosition
        );

        if (!saveSucceeded) {
            console.error(
                'Championship records were restored because saving failed.'
            );

            return finalStandings;
        }

        return finalStandings;
    }




    endGame() {
        this.cancelPendingTransition();

        this.gameStarted = false;
        this.stageEnding = true;
        this.navigationOpen = false;
        this.updateFrameRateLimit();
        this.setMobileControlsActive(false);

        const practiceSession =
            this.isPracticeMode || this.isPracticeReplay;

        let standings;

        if (practiceSession) {
            standings = [...this.competitors].sort((a, b) => {
                if (b.stageScore !== a.stageScore) {
                    return b.stageScore - a.stageScore;
                }

                return b.stageCollected - a.stageCollected;
            });
        } else {
            standings = this.endCompetition() ||
                [...this.competitors].sort((a, b) => b.score - a.score);
        }

        const saveFailed =
            !practiceSession &&
            this.competitionSaveFailed === true;

        const lines = standings.map((competitor, index) => {
            if (practiceSession) {
                return (index + 1) + '. ' +
                    competitor.competitorName +
                    ' - ' + competitor.stageScore +
                    ' PTS - ' +
                    competitor.stageCollected +
                    ' BEACONS';
            }

            return (index + 1) + '. ' +
                competitor.competitorName +
                ' - ' + competitor.score +
                ' PTS - ' +
                competitor.stageWins +
                ' STAGE WINS';
        });

        const championshipComplete =
            this.competition &&
            this.competition.completedStages.length === STAGES.length;

        const resultMessage = practiceSession
            ? 'YOUR PRACTICE SESSION HAS ENDED.\n\n' +
              'PRACTICE STAGE RESULTS\n\n' +
              lines.join('\n') +
              '\n\nNo official career points, trophies or competition records were changed.'
            : 'YOUR COMPETITION HAS ENDED.\n\n' +
              'FINAL STANDINGS\n\n' +
              lines.join('\n') +
              (
                  saveFailed
                      ? '\n\nWARNING: YOUR CHAMPIONSHIP RECORDS COULD NOT BE SAVED.\n\nYour results are still available. Retry saving before leaving this screen.'
                      : championshipComplete
                          ? '\n\nYour completed championship results have been saved.'
                          : '\n\nThis competition was incomplete. No permanent career record was created.'
              );

        const buttons = createEndGameButtons(saveFailed, {
            retry: () => this.endGame(),
            home: () => {
                this.isPracticeMode = false;
                this.isPracticeReplay = false;
                this.showStageSelection();
            }
        });

        this.showResultsOverlay(
            practiceSession ? 'PRACTICE ENDED' : 'GAME ENDED',
            resultMessage,
            buttons
        );
    }

    showStageSelection() {
        this.cancelPendingTransition();

        this.gameStarted = false;
        this.stageEnding = false;
        this.navigationOpen = false;
        this.updateFrameRateLimit();
        this.setMobileControlsActive(false);

        const practiceSession =
            this.isPracticeMode || this.isPracticeReplay;

        // Never end or save an official competition
        // merely because the player is leaving practice.
        if (
            !practiceSession &&
            this.competition &&
            !this.competitionSaved
        ) {
            this.endCompetition();

            // Do not leave the competition screen if career saving failed.
            if (this.competitionSaveFailed === true) {
                this.showResultsOverlay(
                    'CAREER SAVE FAILED',
                    'Your championship results could not be saved. Your records have been protected. Retry the save before leaving this screen.',
                    [
                        {
                            label: 'RETRY SAVE',
                            callback: () => this.showChampionshipFinal()
                        }
                    ]
                );

                return;
            }
        }

        // Clear practice flags only after protecting
        // the official competition from practice cleanup.
        this.isPracticeMode = false;
        this.isPracticeReplay = false;

        this.beacons.forEach(beacon => {
            destroyBeaconVisual(this.tweens, beacon);

            beacon.collecting = false;
        });

        this.beacons = [];

        this.competitors.forEach(competitor => {
            competitor.isCollecting = false;
            competitor.velocityX = 0;
            competitor.velocityY = 0;
        });

        this.renderSetupOverlay();
        this.uiRoot.style.display = 'flex';
    }

    // =================================================
    // MANUAL STAGE PICKER
    // =================================================

    showManualStagePicker() {
        this.gameStarted = false;
        this.stageEnding = false;
        this.updateFrameRateLimit();
        this.setMobileControlsActive(false);

        const practiceSession =
            this.isPracticeMode || this.isPracticeReplay;

        this.uiRoot.replaceChildren();

        const panel = this.createPanel();

        const title = document.createElement('h2');
        title.textContent = practiceSession
            ? 'SELECT A PRACTICE STAGE'
            : 'SELECT YOUR NEXT STAGE';
        title.style.cssText =
            'color:#73eaff;margin:0 0 12px;font-size:21px;';

        const description = document.createElement('p');
        description.textContent = practiceSession
            ? 'Choose any of the 10 stages. Practice results will not affect your official competition scores, trophies or career records.'
            : 'Choose any stage. Your competition scores and trophy count will continue accumulating.';
        description.style.cssText =
            'color:#c5dce9;font-size:12px;line-height:1.6;';

        const select = document.createElement('select');

        select.style.cssText = `
            width:100%;
            box-sizing:border-box;
            padding:12px;
            border-radius:7px;
            border:1px solid #3c9dbb;
            background:#071b2d;
            color:white;
            font-size:14px;
            margin-top:15px;
        `;

        STAGES.forEach((stage, index) => {
            const option = document.createElement('option');
            option.value = String(index);
            option.textContent =
                'STAGE ' + (index + 1) +
                ' - ' + stage.name +
                ' (' + stage.beacons + ' BEACONS)';
            select.appendChild(option);
        });

        select.value = String(this.currentStageIndex);

        panel.append(title, description, select);

        panel.appendChild(
            this.makeButton(
                practiceSession
                    ? 'START PRACTICE STAGE'
                    : 'START SELECTED STAGE',
                () => {
                    this.currentStageIndex = Number(select.value);

                    // Keep every stage selected from a practice
                    // stage picker inside practice mode.
                    if (practiceSession) {
                        this.isPracticeMode = true;
                        this.isPracticeReplay = false;
                    }

                    this.startStage(this.currentStageIndex);
                    this.uiRoot.style.display = 'none';
                }
            )
        );

        panel.appendChild(
            this.makeButton(
                practiceSession ? 'END PRACTICE' : 'END GAME',
                () => this.endGame()
            )
        );

        panel.appendChild(
            this.makeButton('BACK TO HOME', () => {
                this.showStageSelection();
            })
        );

        this.uiRoot.appendChild(panel);
        this.uiRoot.style.display = 'flex';
    }

    // =================================================
    // STAGE MANAGEMENT
    // =================================================



    startStage(index) {
        this.cancelPendingTransition();

        this.currentStageIndex = Phaser.Math.Clamp(
            index,
            0,
            STAGES.length - 1
        );

        const stage = STAGES[this.currentStageIndex];

        // Determine whether this stage is an official attempt
        // or a practice replay.
        this.isPracticeReplay = !this.isPracticeMode && Boolean(
            this.competition &&
            this.competition.completedStages.includes(
                this.currentStageIndex
            )
        );

        // Hide setup, results and selection screens.
        if (this.uiRoot) {
            this.uiRoot.style.display = 'none';
        }

        this.navigationOpen = false;
        this.stageEnding = false;
        this.gameStarted = true;
        this.updateFrameRateLimit();
        this.setMobileControlsActive(true);

        // Remove old beacons and their animations.
        this.beacons.forEach(beacon => {
            destroyBeaconVisual(this.tweens, beacon);
        });

        this.beacons = [];

        // Reset stage-specific competitor statistics.
        // Preserve cumulative official scores and trophies.
        this.competitors.forEach(competitor => {
            competitor.isCollecting = false;
            competitor.velocityX = 0;
            competitor.velocityY = 0;
            competitor.stageScore = 0;
            competitor.stageCollected = 0;
        });

        const width = this.scale.width;
        const height = this.scale.height;

        this.player.setPosition(width * 0.50, height * 0.61);
        this.rivalOne.setPosition(width * 0.24, height * 0.61);
        this.rivalTwo.setPosition(width * 0.76, height * 0.61);

        // Give each AI rival a fresh behaviour profile.
        this.configureRivalAI(this.rivalOne, 'aggressive');
        this.configureRivalAI(this.rivalTwo, 'tactical');

        this.player.rotation = 0;
        this.rivalOne.rotation = 0;
        this.rivalTwo.rotation = 0;

        this.playerVelocityX = 0;
        this.playerVelocityY = 0;

        // Human pilot boost system.
        this.boostEnergy = 100;
        this.boostActive = false;
        this.boostNeedsRelease = false;
        this.boostRechargeRate = 16;

        // Generate the correct number of beacons.
        this.createBeacons(width, height, stage.beacons);
        // Display stage information and identify practice attempts.
        this.messageText.setText(
            (this.isPracticeReplay ? 'PRACTICE REPLAY — ' : '') +
            'STAGE ' + (this.currentStageIndex + 1) + ': ' +
            stage.name.toUpperCase() +
            '\n' + stage.beacons +
            ' BEACONS — ' + stage.points +
            ' POINTS EACH'
        );

        this.updateLeaderboard();

        this.time.delayedCall(2200, () => {
            if (this.gameStarted && !this.stageEnding) {
                this.messageText.setText('');
            }
        });
    }

    checkStageCompletion() {
        if (this.stageEnding) return;
        if (!this.beacons.length) return;
        if (!this.beacons.every(beacon => beacon.collected)) return;

        this.stageEnding = true;
        this.gameStarted = false;
        this.updateFrameRateLimit();
        this.setMobileControlsActive(false);

        const stage = STAGES[this.currentStageIndex];

        const standings = [...this.competitors].sort(
            (a, b) => b.stageScore - a.stageScore
        );

        const winningScore = standings[0].stageScore;

        const winners = standings.filter(
            competitor => competitor.stageScore === winningScore
        );

        const standingsText = standings.map((competitor, index) =>
            (index + 1) + '. ' +
            competitor.competitorName +
            ' - ' + competitor.stageScore + ' PTS'
        ).join('\n');

        // Standalone practice and practice replays must never
        // enter the official championship results process.
        if (this.isPracticeMode || this.isPracticeReplay) {
            const practiceLeader = winners
                .map(winner => winner.competitorName)
                .join(', ');

            this.showResultsOverlay(
                'PRACTICE COMPLETE',
                'STAGE ' + (this.currentStageIndex + 1) +
                ' - ' + stage.name +
                '\n\nPRACTICE LEADER: ' + practiceLeader +
                '\n\nPRACTICE STANDINGS\n\n' +
                standingsText +
                '\n\nNo official championship points, victories or trophies were changed.',
                [
                    {
                        label: 'REPLAY THIS STAGE',
                        callback: () => {
                            this.startStage(this.currentStageIndex);
                            this.uiRoot.style.display = 'none';
                        }
                    },
                    {
                        label: 'CHOOSE ANOTHER STAGE',
                        callback: () => this.showManualStagePicker()
                    },
                    {
                        label: 'END PRACTICE',
                        callback: () => this.endGame()
                    }
                ]
            );

            return;
        }

        // Only official competitions reach this point.
        this.recordStageResult(stage, standings);

        this.messageText.setText(
            'STAGE ' + (this.currentStageIndex + 1) + ' COMPLETE!'
        );

        const championshipComplete =
            this.competition &&
            this.competition.completedStages.length === STAGES.length;

        // Automated mode progresses through the stages.
        if (
            this.flightMode === 'automated' &&
            !championshipComplete &&
            this.currentStageIndex < STAGES.length - 1
        ) {
            const winnerText = winners
                .map(winner => winner.competitorName)
                .join(', ');

            this.stageTransitionTimer = this.time.delayedCall(4500, () => {
                this.stageTransitionTimer = null;

                if (!this.gameStarted && this.stageEnding) {
                    this.currentStageIndex++;
                    this.startStage(this.currentStageIndex);
                }
            });

            this.showResultsOverlay(
                'STAGE TROPHY AWARDED!',
                'STAGE ' + (this.currentStageIndex + 1) +
                ' - ' + stage.name +
                '\n\nTROPHY WINNER: ' + winnerText +
                '\n\nSTAGE STANDINGS\n\n' +
                standingsText +
                '\n\nNext stage begins automatically.',
                [
                    {
                        label: 'CONTINUE TO NEXT STAGE',
                        callback: () => {
                            this.cancelPendingTransition();
                            this.currentStageIndex++;
                            this.startStage(this.currentStageIndex);
                            this.uiRoot.style.display = 'none';
                        }
                    },
                    {
                        label: 'END GAME',
                        callback: () => this.endGame()
                    }
                ]
            );

            return;
        }

        // Complete the championship after all ten distinct stages.
        if (championshipComplete) {
            this.showChampionshipFinal();
            return;
        }

        // Manual mode allows the player to select another stage.
        if (this.flightMode === 'manual') {
            this.showResultsOverlay(
                'STAGE TROPHY AWARDED!',
                'STAGE ' + (this.currentStageIndex + 1) +
                ' - ' + stage.name +
                '\n\nTROPHY WINNER: ' +
                winners.map(winner => winner.competitorName).join(', ') +
                '\n\nSTAGE STANDINGS\n\n' +
                standingsText,
                [
                    {
                        label: 'CHOOSE NEXT STAGE',
                        callback: () => this.showManualStagePicker()
                    },
                    {
                        label: 'END GAME',
                        callback: () => this.endGame()
                    }
                ]
            );

            return;
        }
    }
    showChampionshipFinal() {
        const standings = [...this.competitors].sort((a, b) => {
            if (b.stageWins !== a.stageWins) {
                return b.stageWins - a.stageWins;
            }

            if (b.score !== a.score) {
                return b.score - a.score;
            }

            return b.collected - a.collected;
        });

        const awards = [
            'GRAND CHAMPION',
            'RUNNER-UP',
            'THIRD PLACE'
        ];

        const lines = standings.map((competitor, index) =>
            awards[index] + '\n' +
            competitor.competitorName +
            '\nStage victories: ' + competitor.stageWins +
            '\nTotal points: ' + competitor.score +
            '\nBeacons collected: ' + competitor.collected
        );

        // Attempt to save the completed official championship.
        this.endCompetition();

        const saveFailed = this.competitionSaveFailed === true;

        const description =
            'THE FINAL CHAMPIONSHIP RESULTS\n\n' +
            lines.join('\n\n') +
            '\n\nRANKING RULES\n' +
            '1. Most stage victories\n' +
            '2. Highest cumulative points\n' +
            '3. Most beacons collected\n\n' +
            (
                saveFailed
                    ? 'WARNING: YOUR CAREER RECORDS COULD NOT BE SAVED.\n\n' +
                      'Your championship results are still available. ' +
                      'Check your browser storage and try saving again.'
                    : 'Your pilot record and trophy history have been saved.'
            );

        const buttons = saveFailed
            ? [
                {
                    label: 'RETRY SAVE',
                    callback: () => this.showChampionshipFinal()
                }
            ]
            : [
                {
                    label: 'NEW CHAMPIONSHIP',
                    callback: () => this.showStageSelection()
                },
                {
                    label: 'PRACTICE ANY STAGE',
                    callback: () => {
                        // Keep the completed championship intact.
                        this.isPracticeMode = true;
                        this.isPracticeReplay = false;

                        this.selectedStageIndex = this.currentStageIndex;
                        this.showManualStagePicker();
                    }
                }
            ];

        this.showResultsOverlay(
            'CHAMPIONSHIP COMPLETE!',
            description,
            buttons
        );

        this.gameStarted = false;
        this.updateFrameRateLimit();
    }

    // =================================================
    // COMPETITORS
    // =================================================

    createCompetitors(width, height) {
        this.player = this.createSaucer(
            width * 0.50, height * 0.62, 0x8B35D6, 'PILOT'
        );
        this.player.competitorId = COMPETITOR_IDS.PLAYER;

        this.rivalOne = this.createSaucer(
            width * 0.23, height * 0.31, 0xffb347, 'ORBIT-7'
        );
        this.rivalOne.competitorId = COMPETITOR_IDS.ORBIT_7;

        this.rivalTwo = this.createSaucer(
            width * 0.77, height * 0.31, 0x56e58d, 'VERDANT-9'
        );
        this.rivalTwo.competitorId = COMPETITOR_IDS.VERDANT_9;

        this.competitors = [
            this.player,
            this.rivalOne,
            this.rivalTwo
        ];

        this.playerVelocityX = 0;
        this.playerVelocityY = 0;

        this.competitors.forEach(competitor => {
            competitor.velocityX = 0;
            competitor.velocityY = 0;
            competitor.score = 0;
            competitor.collected = 0;
            competitor.stageScore = 0;
            competitor.stageCollected = 0;
            competitor.stageWins = 0;

            competitor.beam = this.add.graphics();
            competitor.beam.setDepth(18);

            competitor.nameLabel = this.add.text(
                competitor.x,
                competitor.y - 43,
                competitor.competitorName,
                {
                    fontFamily: 'Arial',
                    fontSize: '11px',
                    fontStyle: 'bold',
                    color: competitor === this.player ? '#64eaff' :
                        competitor === this.rivalOne ? '#ffc77d' : '#7dffae',
                    stroke: '#07182b',
                    strokeThickness: 4
                }
            ).setOrigin(0.5).setDepth(30);
        });
    }

    createSaucer(x, y, colour, name) {
        const saucer = this.add.container(x, y);

        saucer.competitorName = name;
        saucer.colour = colour;

        const glow = this.add.ellipse(0, 3, 110, 65, colour, 0.12);
        const underside = this.add.ellipse(0, 7, 78, 29, 0x183b50);
        const undersideRim = this.add.ellipse(0, 7, 84, 27);

        undersideRim.setStrokeStyle(3, colour, 0.9);
        undersideRim.setFillStyle(0x000000, 0);

        const hullShadow = this.add.ellipse(0, 2, 104, 37, 0x102d43);
        const hull = this.add.ellipse(0, -2, 100, 35, 0xc4e5ee);
        const hullHighlight = this.add.ellipse(0, -6, 77, 20, 0xf0ffff, 0.85);
        const hullRim = this.add.ellipse(0, -2, 104, 35);

        hullRim.setStrokeStyle(3, colour, 1);
        hullRim.setFillStyle(0x000000, 0);

        const cockpitGlow = this.add.circle(0, -11, 24, colour, 0.28);
        const cockpit = this.add.ellipse(0, -12, 43, 22, 0x14506d);
        const cockpitGlass = this.add.ellipse(-5, -16, 21, 8, 0xbaf7ff, 0.9);

        const lights = [];

        for (let i = 0; i < 8; i++) {
            const angle = Math.PI * 2 * i / 8;

            lights.push(this.add.circle(
                Math.cos(angle) * 43,
                Math.sin(angle) * 12 - 2,
                3.5,
                colour,
                1
            ));
        }

        const ventGlow = this.add.circle(0, 16, 15, colour, 0.5);
        const ventOuter = this.add.circle(0, 16, 10, 0x153d58);
        const ventInner = this.add.circle(0, 16, 6, 0x7ff6ff, 0.95);

        saucer.add([
            glow, underside, undersideRim, hullShadow,
            hull, hullHighlight, hullRim, cockpitGlow,
            cockpit, cockpitGlass, ...lights,
            ventGlow, ventOuter, ventInner
        ]);

        saucer.setDepth(20);
        saucer.ventGlow = ventGlow;
        saucer.glow = glow;

        addDecorativeTween(this.tweens, {
            targets: glow,
            alpha: { from: 0.08, to: 0.22 },
            scale: { from: 0.9, to: 1.15 },
            duration: 900,
            yoyo: true,
            repeat: -1
        }, this.reducedMotion);

        addDecorativeTween(this.tweens, {
            targets: [ventGlow, ventInner],
            alpha: { from: 0.4, to: 1 },
            scale: { from: 0.85, to: 1.25 },
            duration: 450,
            yoyo: true,
            repeat: -1
        }, this.reducedMotion);

        lights.forEach((light, index) => {
            addDecorativeTween(this.tweens, {
                targets: light,
                alpha: { from: 0.35, to: 1 },
                scale: { from: 0.8, to: 1.35 },
                duration: 500 + index * 45,
                yoyo: true,
                repeat: -1
            }, this.reducedMotion);
        });

        return saucer;
    }

    // =================================================
    // PLAYER MOVEMENT
    // =================================================



    updatePlayer(deltaScale = 1) {
        const flightInput = this.flightInputState;

        flightInput.left = this.cursors.left.isDown || this.keys.A.isDown;
        flightInput.right = this.cursors.right.isDown || this.keys.D.isDown;
        flightInput.up = this.cursors.up.isDown || this.keys.W.isDown;
        flightInput.down = this.cursors.down.isDown || this.keys.S.isDown;
        flightInput.joystickX = this.mobileFlightInput.joystickX;
        flightInput.joystickY = this.mobileFlightInput.joystickY;
        flightInput.keyboardBoost = this.keys.BOOST.isDown;
        flightInput.touchBoost = this.mobileFlightInput.boostPointers.size > 0;

        const {
            horizontal,
            vertical,
            boostRequested
        } = combineFlightInput(flightInput, this.flightInputResult);

        if (!boostRequested) {
            this.boostNeedsRelease = false;
        }

        if (this.player.isCollecting) {
            this.boostActive = false;
            return;
        }

        // Preserve existing boost duration and recharge.
        const boostDrainRate = 20;
        const boostRechargeRate = 20;

        this.boostActive =
            boostRequested &&
            !this.boostNeedsRelease &&
            this.boostEnergy > 0;

        if (this.boostActive) {
            this.boostEnergy = Math.max(
                0,
                this.boostEnergy - boostDrainRate * deltaScale / 60
            );

            if (this.boostEnergy <= 0) {
                this.boostNeedsRelease = true;
                this.boostActive = false;
            }
        } else {
            this.boostEnergy = Math.min(
                100,
                this.boostEnergy + boostRechargeRate * deltaScale / 60
            );
        }

        // ENHANCED HUMAN PILOT FLIGHT
        const boostMultiplier = this.boostActive ? 1.75 : 1;
        const humanAcceleration = 0.42 * boostMultiplier;

        this.playerVelocityX +=
            horizontal * humanAcceleration * deltaScale;

        this.playerVelocityY +=
            vertical * 0.30 * boostMultiplier * deltaScale;

        // Preserve existing environmental assistance.
        this.applyBeaconAssistance(deltaScale);
        this.applyBoundaryAssistance(deltaScale);
        this.applyWind(deltaScale);

        // MOVEMENT FRICTION
        this.playerVelocityX *= Math.pow(0.91, deltaScale);
        this.playerVelocityY *= Math.pow(0.94, deltaScale);

        // ENHANCED SPEED LIMITS
        const maximumSpeed = this.boostActive ? 7.0 : 5.8;
        const maximumVerticalSpeed = this.boostActive ? 5.0 : 4.0;

        this.playerVelocityX = Phaser.Math.Clamp(
            this.playerVelocityX,
            -maximumSpeed,
            maximumSpeed
        );

        this.playerVelocityY = Phaser.Math.Clamp(
            this.playerVelocityY,
            -maximumVerticalSpeed,
            maximumVerticalSpeed
        );

        // UPDATE POSITION
        this.player.x += this.playerVelocityX * deltaScale;
        this.player.y += this.playerVelocityY * deltaScale;

        this.keepSaucerInBounds(this.player);

        // SMOOTH SAUCER ROTATION
        const rotationAlpha =
            1 - Math.pow(1 - 0.12, deltaScale);

        this.player.rotation = Phaser.Math.Linear(
            this.player.rotation,
            this.playerVelocityX * 0.055,
            rotationAlpha
        );
    }




    // =================================================
    // AI MOVEMENT
    // =================================================

    configureRivalAI(rival, personality) {
        rival.aiPersonality = personality;

        // Generate a fresh behaviour profile for this stage.
        rival.aiStyle = {
            preferencePhase: Phaser.Math.FloatBetween(
                0,
                Math.PI * 2
            ),

            preferenceStrength: Phaser.Math.FloatBetween(
                0.08,
                0.16
            ),

            approachOffset: Phaser.Math.FloatBetween(
                -0.32,
                0.32
            ),

            wanderStrength: Phaser.Math.FloatBetween(
                0.045,
                0.12
            ),

            wanderFrequency: Phaser.Math.FloatBetween(
                0.65,
                1.25
            ),

            tacticalAwareness: Phaser.Math.FloatBetween(
                0.85,
                1.25
            ),

            contestDrive: Phaser.Math.FloatBetween(
                0.10,
                0.20
            ),

            targetStickiness: Phaser.Math.FloatBetween(
                0.88,
                0.94
            ),

            movementPhase: Phaser.Math.FloatBetween(
                0,
                Math.PI * 2
            )
        };

        rival.aiTarget = null;
    }

    updateRival(rival, deltaScale = 1) {
        if (rival.isCollecting) return;

        const style = rival.aiStyle;

        if (!style) return;

        let target = null;
        let bestTargetScore = Infinity;

        // Evaluate every available beacon.
        this.beacons.forEach((beacon, index) => {
            if (beacon.collected || beacon.collecting) return;

            const distance = Phaser.Math.Distance.Between(
                rival.x,
                rival.y,
                beacon.visual.x,
                beacon.visual.y
            );

            const beaconPreference =
                1 +
                Math.sin(
                    (index + 1) * 1.618 +
                    style.preferencePhase
                ) * style.preferenceStrength;

            let targetScore = distance * beaconPreference;

            if (beacon === rival.aiTarget) {
                targetScore *= style.targetStickiness;
            }

            // Aggressive personality.
            if (rival.aiPersonality === 'aggressive') {
                this.competitors.forEach(other => {
                    if (other === rival) return;

                    const otherDistance = Phaser.Math.Distance.Between(
                        other.x,
                        other.y,
                        beacon.visual.x,
                        beacon.visual.y
                    );

                    if (otherDistance < 170) {
                        const pressure = (170 - otherDistance) / 170;

                        targetScore *=
                            1 - style.contestDrive * pressure;
                    }
                });
            }

            // Tactical personality.
            if (rival.aiPersonality === 'tactical') {
                this.competitors.forEach(other => {
                    if (other === rival) return;

                    const otherDistance = Phaser.Math.Distance.Between(
                        other.x,
                        other.y,
                        beacon.visual.x,
                        beacon.visual.y
                    );

                    if (otherDistance < 180) {
                        const pressure = (180 - otherDistance) / 180;

                        targetScore +=
                            pressure * 65 * style.tacticalAwareness;
                    }
                });
            }

            if (targetScore < bestTargetScore) {
                bestTargetScore = targetScore;
                target = beacon;
            }
        });

        rival.aiTarget = target;

        if (!target) return;

        const directAngle = Phaser.Math.Angle.Between(
            rival.x,
            rival.y,
            target.visual.x,
            target.visual.y
        );

        const time = this.time.now / 1000;

        const changingWander =
            Math.sin(
                time * style.wanderFrequency +
                style.movementPhase
            ) * style.wanderStrength;

        const secondaryWander =
            Math.cos(
                time * 0.43 +
                style.movementPhase
            ) * 0.045;

        const approachAngle =
            directAngle +
            style.approachOffset +
            changingWander +
            secondaryWander;

        // Progressive AI difficulty based on the current stage.
        const stageDifficulty =
            STAGES[this.currentStageIndex].difficulty;

        const aiDifficultyScale =
            1 + (stageDifficulty - 1) * 0.30;

// AI acceleration increases gradually across stages.
        rival.velocityX +=
            Math.cos(approachAngle) *
            0.35 *
            aiDifficultyScale *
            deltaScale;

        rival.velocityY +=
            Math.sin(approachAngle) *
            0.25 *
            aiDifficultyScale *
            deltaScale;

        // Frame-rate-adjusted wind.
        this.windZones.forEach(zone => {
            const distance = Phaser.Math.Distance.Between(
                rival.x,
                rival.y,
                zone.x,
                zone.y
            );

            if (distance < zone.radius) {
                const strength = 1 - distance / zone.radius;

                rival.velocityX +=
                    zone.forceX * strength * 0.045 * deltaScale;

                rival.velocityY +=
                    zone.forceY * strength * 0.045 * deltaScale;
            }
        });

        // Frame-rate-independent friction.
        rival.velocityX *= Math.pow(0.91, deltaScale);
        rival.velocityY *= Math.pow(0.94, deltaScale);

        // Later stages allow rivals slightly higher maximum speeds.
        const maximumHorizontalSpeed =
            5 + (stageDifficulty - 1) * 1.0;

        const maximumVerticalSpeed =
            3.5 + (stageDifficulty - 1) * 0.65;

        rival.velocityX = Phaser.Math.Clamp(
            rival.velocityX,
            -maximumHorizontalSpeed,
            maximumHorizontalSpeed
        );

        rival.velocityY = Phaser.Math.Clamp(
            rival.velocityY,
            -maximumVerticalSpeed,
            maximumVerticalSpeed
        );

        rival.x += rival.velocityX * deltaScale;
        rival.y += rival.velocityY * deltaScale;

        this.keepSaucerInBounds(rival);

        const rotationAlpha = 1 - Math.pow(1 - 0.12, deltaScale);

        rival.rotation = Phaser.Math.Linear(
            rival.rotation,
            rival.velocityX * 0.055,
            rotationAlpha
        );
    }



    keepSaucerInBounds(saucer) {
        saucer.x = Phaser.Math.Clamp(saucer.x, 65, this.scale.width - 65);
        saucer.y = Phaser.Math.Clamp(saucer.y, 120, this.scale.height - 75);
    }

    applyBoundaryAssistance(deltaScale = 1) {
        const margin = 90;
        const strength = 0.055 * deltaScale;

        const left = 65;
        const right = this.scale.width - 65;
        const top = 120;
        const bottom = this.scale.height - 75;

        if (this.player.x < left + margin) {
            this.playerVelocityX += strength;
        }

        if (this.player.x > right - margin) {
            this.playerVelocityX -= strength;
        }

        if (this.player.y < top + margin) {
            this.playerVelocityY += strength;
        }

        if (this.player.y > bottom - margin) {
            this.playerVelocityY -= strength;
        }
    }


    applyWind(deltaScale = 1) {
        this.windZones.forEach(zone => {
            const distance = Phaser.Math.Distance.Between(
                this.player.x,
                this.player.y,
                zone.x,
                zone.y
            );

            if (distance < zone.radius) {
                const strength = 1 - distance / zone.radius;

                this.playerVelocityX +=
                    zone.forceX * strength * 0.045 * deltaScale;

                this.playerVelocityY +=
                    zone.forceY * strength * 0.045 * deltaScale;
            }
        });
    }


    applyBeaconAssistance(deltaScale = 1) {
        if (this.player.isCollecting) return;

        let nearestBeacon = null;
        let nearestDistance = Infinity;

        this.beacons.forEach(beacon => {
            if (beacon.collected || beacon.collecting) return;

            const distance = Phaser.Math.Distance.Between(
                this.player.x,
                this.player.y + 16,
                beacon.visual.x,
                beacon.visual.y
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestBeacon = beacon;
            }
        });

        const guidanceRange = 160;

        if (!nearestBeacon || nearestDistance > guidanceRange) return;

        const angle = Phaser.Math.Angle.Between(
            this.player.x,
            this.player.y + 16,
            nearestBeacon.visual.x,
            nearestBeacon.visual.y
        );

        const strength =
            (1 - nearestDistance / guidanceRange) * 0.0385;

        this.playerVelocityX +=
            Math.cos(angle) * strength * deltaScale;

        this.playerVelocityY +=
            Math.sin(angle) * strength * deltaScale;
    }


    // =================================================
    // BEACONS
    // =================================================


    createBeacons(width, height, count) {
        const stage = STAGES[this.currentStageIndex];
        const stageColour = stage.beaconColor;

        // Generate 55 possible beacon positions.
        // This guarantees enough positions for every stage.
        const positions = [];

        const columns = 11;
        const rows = 5;

        for (let row = 0; row < rows; row++) {
            for (let column = 0; column < columns; column++) {
                const x = 100 + column * 76;
                const y = 155 + row * 70;

                positions.push([
                    x + Phaser.Math.Between(-12, 12),
                    y + Phaser.Math.Between(-10, 10)
                ]);
            }
        }

        // Shuffle positions to create varied beacon arrangements.
        Phaser.Utils.Array.Shuffle(positions);

        // Create exactly the number of beacons required.
        positions.slice(0, count).forEach(([x, y], index) => {
            const visual = this.add.container(x, y);

            const outerGlow = this.add.circle(
                0, 0, 29, stageColour, 0.20
            );

            const ring = this.add.circle(0, 0, 18);

            ring.setStrokeStyle(3, stageColour, 1);
            ring.setFillStyle(stageColour, 0.14);

            const crystal = this.add.triangle(
                0, 0,
                0, -20,
                14, 0,
                0, 20,
                stageColour
            );

            const highlight = this.add.triangle(
                0, 0,
                0, -20,
                0, 20,
                -7, 0,
                0xffffff
            );

            visual.add([
                outerGlow,
                ring,
                crystal,
                highlight
            ]);

            visual.setDepth(12);

            addDecorativeTween(this.tweens, {
                targets: visual,
                y: y - 9,
                duration: 1100 + index * 50,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            }, this.reducedMotion);

            addDecorativeTween(this.tweens, {
                targets: outerGlow,
                alpha: { from: 0.2, to: 0.75 },
                scale: { from: 0.85, to: 1.35 },
                duration: 900 + index * 35,
                yoyo: true,
                repeat: -1
            }, this.reducedMotion);

            this.beacons.push({
                visual,
                outerGlow,
                collected: false,
                collecting: false,
                points: stage.points
            });
        });
    }


    // =================================================
    // BEACON COLLECTION
    // =================================================


    updateCollection() {
        // Collect all competitors' beacon claims before awarding
        // any beacon. This prevents fixed array order from deciding
        // who gets a beacon when competitors arrive together.

        const claims = [];

        this.competitors.forEach(competitor => {
            competitor.beam.clear();

            if (competitor.isCollecting) return;

            let nearestBeacon = null;
            let nearestDistance = Infinity;

            // Find this competitor's nearest available beacon.
            this.beacons.forEach(beacon => {
                if (beacon.collected || beacon.collecting) return;

                const distance = Phaser.Math.Distance.Between(
                    competitor.x,
                    competitor.y + 16,
                    beacon.visual.x,
                    beacon.visual.y
                );

                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestBeacon = beacon;
                }
            });

            if (!nearestBeacon) return;

            // Preserve the existing tractor-beam appearance.
            if (nearestDistance < 105) {
                const startX = competitor.x;
                const startY = competitor.y + 16;
                const endX = nearestBeacon.visual.x;
                const endY = nearestBeacon.visual.y;

                competitor.beam.lineStyle(
                    15,
                    competitor.colour,
                    0.12
                );

                competitor.beam.lineBetween(
                    startX, startY, endX, endY
                );

                competitor.beam.lineStyle(
                    6,
                    competitor.colour,
                    0.3
                );

                competitor.beam.lineBetween(
                    startX, startY, endX, endY
                );

                competitor.beam.lineStyle(
                    2,
                    0xd8ffff,
                    0.8
                );

                competitor.beam.lineBetween(
                    startX, startY, endX, endY
                );

                competitor.ventGlow.setFillStyle(
                    competitor.colour,
                    0.95
                );
            } else {
                competitor.ventGlow.setFillStyle(
                    competitor.colour,
                    0.45
                );
            }

            // Register a collection claim instead of immediately
            // awarding the beacon.
            const collectionRadius =
                competitor === this.player ? 65 : 55;

            if (nearestDistance < collectionRadius) {
                claims.push({
                    beacon: nearestBeacon,
                    competitor,
                    distance: nearestDistance
                });
            }
        });

        // Group claims by beacon.
        const beaconClaims = new Map();

        claims.forEach(claim => {
            if (!beaconClaims.has(claim.beacon)) {
                beaconClaims.set(claim.beacon, []);
            }

            beaconClaims.get(claim.beacon).push(claim);
        });

        // Resolve each beacon independently.
        beaconClaims.forEach(contenders => {
            // The closest saucer wins.
            const closestDistance = Math.min(
                ...contenders.map(item => item.distance)
            );

            // Treat practically equal distances as a tie.
            const tiedContenders = contenders.filter(
                item => Math.abs(
                    item.distance - closestDistance
                ) < 0.01
            );

            // Randomly resolve exact ties so no competitor
            // receives a permanent processing-order advantage.
            const winner = tiedContenders[
                Phaser.Math.Between(0, tiedContenders.length - 1)
                ];

            this.collectBeacon(
                winner.beacon,
                winner.competitor
            );
        });
    }




    collectBeacon(beacon, competitor) {
        if (beacon.collected || beacon.collecting || this.stageEnding) return;

        beacon.collecting = true;
        competitor.isCollecting = true;

        stopBeaconTweens(this.tweens, beacon);

        this.playCollectionSound(competitor);

        this.messageText.setText(
            competitor.competitorName + ' — TRACTOR BEAM ACTIVATED!'
        );

        this.tweens.add({
            targets: beacon.visual,
            x: competitor.x,
            y: competitor.y + 16,
            scale: 0.08,
            alpha: 0.1,
            duration: 650,
            ease: 'Cubic.easeIn',

            onComplete: () => {
                if (!beacon.visual || !beacon.visual.active) {
                    beacon.collecting = false;
                    competitor.isCollecting = false;
                    return;
                }

                beacon.collected = true;
                beacon.collecting = false;

                beacon.visual.destroy();

                const practiceSession =
                    this.isPracticeMode || this.isPracticeReplay;

                // Only official competition collections update
                // cumulative career statistics.
                if (!practiceSession) {
                    competitor.score += beacon.points;
                    competitor.collected += 1;
                }

                // Stage statistics are temporary and used to
                // display the results of this individual stage.
                competitor.stageScore += beacon.points;
                competitor.stageCollected += 1;
                competitor.isCollecting = false;

                this.updateLeaderboard();

                const collectionMessage =
                    competitor.competitorName +
                    ' ABSORBED A BEACON! +' + beacon.points +
                    (practiceSession ? ' — PRACTICE' : '');

                this.messageText.setText(collectionMessage);

                this.checkStageCompletion();

                this.time.delayedCall(2000, () => {
                    if (
                        this.messageText &&
                        this.messageText.text === collectionMessage
                    ) {
                        this.messageText.setText('');
                    }
                });
            }
        });
    }



    // =================================================
    // LEADERBOARD AND HUD
    // =================================================
    createHUD() {
        const hudScale = this.mobileDevice ? 1.15 : 1;
        const leaderboardWidth = this.mobileDevice ? 270 : 250;
        const leaderboardX = this.scale.width - leaderboardWidth - 15;

        // Compact stage information — top left.
        this.stageText = this.add.text(
            25, 14, '', {
                fontFamily: 'Arial',
                fontSize: (10 * hudScale) + 'px',
                fontStyle: 'bold',
                color: '#75eaff',
                stroke: '#07182b',
                strokeThickness: 3,
                lineSpacing: 4
            }
        ).setDepth(30);

        // Smaller leaderboard — extreme top right.
        this.scoreText = this.add.text(
            leaderboardX + 5, 12, '', {
                fontFamily: 'Arial',
                fontSize: (9 * hudScale) + 'px',
                fontStyle: 'bold',
                color: '#ffffff',
                stroke: '#07182b',
                strokeThickness: 2,
                lineSpacing: 4
            }
        ).setDepth(30);
        // Subtle background behind the leaderboard.
        this.leaderboardPanel = this.add.rectangle(
            leaderboardX, 7, leaderboardWidth, 95, 0x06182b, 0.65
        ).setOrigin(0, 0).setDepth(29);

        // Smaller collection notifications.
        this.messageText = this.add.text(
            this.scale.width / 2,
            this.scale.height - 25,
            '',
            {
                fontFamily: 'Arial',
                fontSize: (12 * hudScale) + 'px',
                fontStyle: 'bold',
                color: '#aaffff',
                stroke: '#07182b',
                strokeThickness: 3,
                align: 'center'
            }
        ).setOrigin(0.5).setDepth(35);

        // Human pilot's nearest-beacon target indicator.
        this.targetIndicator = this.add.circle(0, 0, 32);
        this.targetIndicator.setStrokeStyle(2, 0x40dfff, 0.95);
        this.targetIndicator.setFillStyle(0x40dfff, 0);
        this.targetIndicator.setDepth(13);
        this.targetIndicator.setVisible(false);

        // Human pilot boost energy display.
        this.boostPanel = this.add.rectangle(
            25, 83, 185, 38, 0x06182b, 0.85
        ).setOrigin(0, 0).setDepth(29);

        this.boostLabel = this.add.text(
            32, 88, 'BOOST  100%  |  READY',
            {
                fontFamily: 'Arial',
                fontSize: (9 * hudScale) + 'px',
                fontStyle: 'bold',
                color: '#42e58a',
                stroke: '#07182b',
                strokeThickness: 2
            }
        ).setDepth(30);

        this.boostBarBackground = this.add.rectangle(
            32, 109, 170, 7, 0x19364b, 1
        ).setOrigin(0, 0).setDepth(30);

        // Human pilot navigation information.
        this.navigationPanel = this.add.rectangle(
            220, 83, 250, 38, 0x06182b, 0.85
        ).setOrigin(0, 0).setDepth(29);

        this.navigationLabel = this.add.text(
            228, 87, 'TARGET  |  DISTANCE: --',
            {
                fontFamily: 'Arial',
                fontSize: (9 * hudScale) + 'px',
                fontStyle: 'bold',
                color: '#40dfff',
                stroke: '#07182b',
                strokeThickness: 2
            }
        ).setDepth(30);

        this.navigationDetail = this.add.text(
            228, 102, 'DIRECTION: --  |  RANGE: --',
            {
                fontFamily: 'Arial',
                fontSize: (9 * hudScale) + 'px',
                fontStyle: 'bold',
                color: '#aaffff',
                stroke: '#07182b',
                strokeThickness: 2
            }
        ).setDepth(30);

        this.navigationPanel.setVisible(false);
        this.navigationLabel.setVisible(false);
        this.navigationDetail.setVisible(false);
        this.boostBar = this.add.rectangle(
            32, 109, 170, 7, 0x42e58a, 1
        ).setOrigin(0, 0).setDepth(31);

        this.updateLeaderboard();
    }


    updateBoostHUD() {
        if (!this.boostLabel || !this.boostBar) return;

        const energy = Phaser.Math.Clamp(
            Number.isFinite(this.boostEnergy) ? this.boostEnergy : 100,
            0,
            100
        );

        const percentage = Math.round(energy);

        let status = 'RECHARGING';
        let color = 0xffb347;
        let textColor = '#ffb347';

        if (this.boostActive) {
            status = 'BOOST ACTIVE';
            color = 0x40dfff;
            textColor = '#40dfff';
        } else if (energy >= 99.5) {
            status = 'READY';
            color = 0x42e58a;
            textColor = '#42e58a';
        } else if (energy <= 0.5) {
            status = 'RELEASE SHIFT';
            color = 0xff654f;
            textColor = '#ff654f';
        }

        const labelText = 'BOOST  ' + percentage + '%  |  ' + status;
        setTextIfChanged(this.boostLabel, labelText);

        if (this.boostLabelColor !== textColor) {
            this.boostLabel.setColor(textColor);
            this.boostLabelColor = textColor;
        }

        if (this.boostBarColor !== color) {
            this.boostBar.setFillStyle(color, 1);
            this.boostBarColor = color;
        }
        this.boostBar.setScale(energy / 100, 1);
    }


    updateLeaderboard() {
        if (!this.scoreText || !this.competitors.length) return;

        const stage = STAGES[this.currentStageIndex];

        const practiceSession =
            this.isPracticeMode || this.isPracticeReplay;

        if (this.stageText) {
            const activityLabel = this.isPracticeMode
                ? '\nPRACTICE MODE'
                : this.isPracticeReplay
                    ? '\nPRACTICE REPLAY'
                    : '';

            this.stageText.setText(
                'UPDRAFT: THE SIGNAL RUN' +
                '\nSTAGE ' + (this.currentStageIndex + 1) +
                ' - ' + stage.name.toUpperCase() +
                '\n' + stage.points + ' PTS PER BEACON' +
                activityLabel
            );
        }

        const lines = this.competitors.map(competitor => {
            if (practiceSession) {
                return competitor.competitorName +
                    '  ' + competitor.stageScore +
                    ' PTS  |  ' + competitor.stageCollected +
                    ' B  |  PRACTICE';
            }

            return competitor.competitorName +
                '  ' + competitor.score +
                ' PTS  |  ' + competitor.collected +
                ' B  |  ' + competitor.stageWins + ' T';
        });

        this.scoreText.setText(
            (practiceSession ? 'PRACTICE LEADERBOARD\n' : 'LEADERBOARD\n') +
            lines.join('\n')
        );
    }

    updateTargetIndicator(time) {
        if (!this.targetIndicator) return;
        this.navigationTarget = null;
        this.navigationDistance = Infinity;

        if (
            !this.gameStarted ||
            this.stageEnding ||
            !this.player ||
            this.player.isCollecting
        ) {
            this.targetIndicator.setVisible(false);
            return;
        }

        let nearestBeacon = null;
        let nearestDistance = Infinity;

        this.beacons.forEach(beacon => {
            if (
                beacon.collected ||
                beacon.collecting ||
                !beacon.visual ||
                !beacon.visual.active
            ) return;

            const distance = Phaser.Math.Distance.Between(
                this.player.x,
                this.player.y + 16,
                beacon.visual.x,
                beacon.visual.y
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestBeacon = beacon;
            }
        });

        if (!nearestBeacon) {
            this.targetIndicator.setVisible(false);
            return;
        }

        this.navigationTarget = nearestBeacon;
        this.navigationDistance = nearestDistance;

        const pulse = Math.sin(time * 0.006);

        this.targetIndicator.setPosition(
            nearestBeacon.visual.x,
            nearestBeacon.visual.y
        );

        this.targetIndicator.setScale(1.12 + pulse * 0.06);
        this.targetIndicator.setAlpha(0.72 + pulse * 0.18);
        this.targetIndicator.setVisible(true);
    }


    // =================================================
    // MAIN UPDATE
    // =================================================


    updateNavigationHUD() {
        if (
            !this.navigationPanel ||
            !this.navigationLabel ||
            !this.navigationDetail
        ) return;

        const target = this.navigationTarget;

        if (
            !this.gameStarted ||
            this.stageEnding ||
            !this.player ||
            this.player.isCollecting ||
            !target ||
            !target.visual ||
            !target.visual.active
        ) {
            this.navigationPanel.setVisible(false);
            this.navigationLabel.setVisible(false);
            this.navigationDetail.setVisible(false);
            return;
        }

        const dx = target.visual.x - this.player.x;
        const dy = target.visual.y - (this.player.y + 16);

        const horizontal = Math.abs(dx) < 20
            ? ''
            : (dx < 0 ? 'LEFT' : 'RIGHT');

        const vertical = Math.abs(dy) < 20
            ? ''
            : (dy < 0 ? 'ABOVE' : 'BELOW');

        let direction = 'AHEAD';

        if (horizontal && vertical) {
            direction = vertical + '-' + horizontal;
        } else if (horizontal) {
            direction = horizontal;
        } else if (vertical) {
            direction = vertical;
        }

        const distance = Math.round(this.navigationDistance);

        let proximity = 'DISTANT';
        let proximityColor = '#aaffff';

        if (distance <= 100) {
            proximity = 'NEAR';
            proximityColor = '#42e58a';
        } else if (distance <= 250) {
            proximity = 'APPROACHING';
            proximityColor = '#40dfff';
        }

        setTextIfChanged(
            this.navigationLabel,
            'TARGET  |  DISTANCE: ' + distance + ' UNITS'
        );

        setTextIfChanged(
            this.navigationDetail,
            'DIRECTION: ' + direction + '  |  RANGE: ' + proximity
        );

        if (this.navigationDetailColor !== proximityColor) {
            this.navigationDetail.setColor(proximityColor);
            this.navigationDetailColor = proximityColor;
        }

        this.navigationPanel.setVisible(true);
        this.navigationLabel.setVisible(true);
        this.navigationDetail.setVisible(true);
    }
    update(time, delta) {
        if (!this.gameStarted || this.stageEnding) return;

        if (!this.player || !this.windZones) return;

        // Normalize movement against a 60 FPS reference.
        // Cap unusually large frame delays to prevent sudden jumps.
        const deltaScale = Phaser.Math.Clamp(
            delta / (1000 / 60),
            0,
            3
        );

        this.updatePlayer(deltaScale);
        this.updateBoostHUD();

        this.updateRival(this.rivalOne, deltaScale);
        this.updateRival(this.rivalTwo, deltaScale);

        this.competitors.forEach(competitor => {
            competitor.nameLabel.setPosition(
                competitor.x,
                competitor.y - 43
            );
        });

        this.updateCollection();
        this.updateTargetIndicator(time);
        this.updateNavigationHUD();
    }


    // =================================================
    // WIND CURRENTS
    // =================================================

    createWindCurrents(width, height) {
        this.windZones = [
            {
                x: width * 0.30,
                y: height * 0.56,
                radius: 125,
                forceX: 0.75,
                forceY: -0.20,
                label: 'FORWARD WIND'
            },
            {
                x: width * 0.73,
                y: height * 0.43,
                radius: 125,
                forceX: -0.15,
                forceY: -0.85,
                label: 'UPDRAFT'
            }
        ];

        this.windLabelTexts = [];

        this.windZones.forEach((zone, index) => {
            const ring = this.add.ellipse(
                zone.x, zone.y, zone.radius * 2, zone.radius * 1.2
            );

            ring.setStrokeStyle(3, 0x40dfff, 0.65);
            ring.setFillStyle(0x28bfff, 0.08);
            ring.setDepth(8);

            const glow = this.add.circle(
                zone.x, zone.y, 35, 0x28cfff, 0.12
            );

            glow.setDepth(8);

            this.tweens.add({
                targets: [ring, glow],
                alpha: { from: 0.9, to: 0.35 },
                duration: 1100 + index * 300,
                yoyo: true,
                repeat: -1
            });

            const arrowDirection = index === 0 ? 1 : -1;

            for (let i = 0; i < 3; i++) {
                const arrow = this.add.triangle(
                    zone.x + (i - 1) * 32,
                    zone.y,
                    -9, -8, 9, 0, -9, 8,
                    0xb6f6ff
                );

                arrow.setRotation(index === 0 ? 0 : -Math.PI / 2);
                arrow.setDepth(9);

                this.tweens.add({
                    targets: arrow,
                    x: arrow.x + arrowDirection * 28,
                    y: arrow.y - (index === 1 ? 22 : 0),
                    alpha: { from: 1, to: 0.25 },
                    duration: 1300,
                    yoyo: true,
                    repeat: -1,
                    delay: i * 220
                });
            }

            const windLabel = this.add.text(
                zone.x,
                zone.y + zone.radius * 0.68,
                zone.label,
                {
                    fontFamily: 'Arial',
                    fontSize: '11px',
                    fontStyle: 'bold',
                    color: '#a9edff',
                    stroke: '#07182b',
                    strokeThickness: 3
                }
            ).setOrigin(0.5).setDepth(9);

            this.windLabelTexts.push(windLabel);
        });
    }

    // =================================================
    // STARS
    // =================================================

    createStars(width, height) {
        for (let i = 0; i < 115; i++) {
            const x = Phaser.Math.Between(0, width);
            const y = Phaser.Math.Between(0, height * 0.65);
            const radius = Phaser.Math.FloatBetween(1.2, 2.5);

            const glow = this.add.circle(
                x, y, radius * 3.2, 0x36bfff, 0.13
            );

            const star = this.add.circle(x, y, radius, 0xffffff, 1);

            glow.setDepth(0);
            star.setDepth(1);

            addDecorativeTween(this.tweens, {
                targets: [star, glow],
                alpha: { from: 1, to: 0.2 },
                duration: Phaser.Math.Between(650, 1500),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 1200)
            }, this.reducedMotion);
        }
    }

    // =================================================
    // MOUNTAINS
    // =================================================

    createMountains(width, height) {
        const graphics = this.add.graphics();

        graphics.fillStyle(0x153d58, 1);

        graphics.fillPoints([
            { x: 0, y: height * 0.62 },
            { x: 120, y: height * 0.39 },
            { x: 240, y: height * 0.59 },
            { x: 370, y: height * 0.34 },
            { x: 520, y: height * 0.61 },
            { x: 680, y: height * 0.37 },
            { x: 830, y: height * 0.57 },
            { x: width, y: height * 0.39 },
            { x: width, y: height },
            { x: 0, y: height }
        ], true);

        graphics.fillStyle(0x20516a, 0.95);

        graphics.fillPoints([
            { x: 0, y: height * 0.77 },
            { x: 160, y: height * 0.57 },
            { x: 300, y: height * 0.75 },
            { x: 470, y: height * 0.53 },
            { x: 650, y: height * 0.75 },
            { x: 810, y: height * 0.56 },
            { x: width, y: height * 0.73 },
            { x: width, y: height },
            { x: 0, y: height }
        ], true);

        graphics.setDepth(1);

        const ridges = this.add.graphics();

        ridges.lineStyle(2, 0x54b8dc, 0.55);
        ridges.beginPath();

        ridges.moveTo(120, height * 0.39);
        ridges.lineTo(160, height * 0.49);
        ridges.lineTo(190, height * 0.46);

        ridges.moveTo(370, height * 0.34);
        ridges.lineTo(415, height * 0.46);
        ridges.lineTo(450, height * 0.43);

        ridges.moveTo(680, height * 0.37);
        ridges.lineTo(720, height * 0.48);
        ridges.lineTo(760, height * 0.44);

        ridges.strokePath();
        ridges.setDepth(2);
    }

    // =================================================
    // CLOUDS
    // =================================================

    createClouds(width, height) {
        const positions = [
            [width * 0.15, height * 0.29, 1.0],
            [width * 0.72, height * 0.23, 1.3],
            [width * 0.48, height * 0.46, 0.85],
            [width * 0.90, height * 0.43, 0.95],
            [width * 0.30, height * 0.55, 0.75]
        ];

        positions.forEach(([x, y, scale], index) => {
            const cloud = this.add.container(x, y);

            const puffs = [
                [-40, 7, 28],
                [-12, -8, 39],
                [20, 2, 34],
                [48, 9, 25]
            ];

            puffs.forEach(([offsetX, offsetY, radius]) => {
                cloud.add(this.add.circle(
                    offsetX * scale,
                    offsetY * scale,
                    radius * scale,
                    0x9bd8f4,
                    0.30
                ));
            });

            cloud.setDepth(index < 2 ? 3 : 4);

            addDecorativeTween(this.tweens, {
                targets: cloud,
                x: x + 65,
                duration: 4500 + index * 700,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            }, this.reducedMotion);
        });
    }

    // =================================================
    // FLOATING ISLANDS
    // =================================================

    createIslands(width, height) {
        this.createIsland(width * 0.17, height * 0.73, 0.85);
        this.createIsland(width * 0.78, height * 0.68, 1.15);
        this.createIsland(width * 0.48, height * 0.91, 0.65);
        this.createIsland(width * 0.39, height * 0.57, 0.38);
    }

    createIsland(x, y, scale) {
        const island = this.add.container(x, y);

        const rock = this.add.triangle(
            0, 37 * scale,
            -82 * scale, 0,
            82 * scale, 0,
            0, 125 * scale,
            0x172b3b
        );

        const rockLayer = this.add.triangle(
            0, 43 * scale,
            -59 * scale, 0,
            59 * scale, 0,
            0, 100 * scale,
            0x294b5c
        );

        const surface = this.add.ellipse(
            0, 0, 190 * scale, 48 * scale, 0x438e87
        );

        const grass = this.add.ellipse(
            -5 * scale, -8 * scale,
            130 * scale, 16 * scale, 0x72b88a
        );

        const crystalGlow = this.add.circle(
            42 * scale, -27 * scale,
            22 * scale, 0x20dfff, 0.25
        );

        const crystal = this.add.triangle(
            42 * scale, -28 * scale,
            -10 * scale, 18 * scale,
            10 * scale, 18 * scale,
            0, -25 * scale,
            0x63efff
        );

        const crystalHighlight = this.add.triangle(
            42 * scale, -28 * scale,
            0, -25 * scale,
            10 * scale, 18 * scale,
            0, 10 * scale,
            0xd8ffff
        );

        island.add([
            rock, rockLayer, surface, grass,
            crystalGlow, crystal, crystalHighlight
        ]);

        island.setDepth(5);

        addDecorativeTween(this.tweens, {
            targets: island,
            y: y - 8,
            duration: 2600 + Math.random() * 1000,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        }, this.reducedMotion);
    }

    // =================================================
    // ATMOSPHERIC PARTICLES
    // =================================================

    createParticles(width, height) {
        if (this.reducedMotion) return;

        for (let i = 0; i < 18; i++) {
            this.createParticle(width, height);
        }
    }

    createParticle(width, height) {
        if (this.reducedMotion) return;

        const x = Phaser.Math.Between(0, width);
        const y = Phaser.Math.Between(100, height);

        const particle = this.add.circle(
            x, y, Phaser.Math.FloatBetween(2, 3.5), 0x52dcff, 0.9
        );

        const glow = this.add.circle(x, y, 7, 0x20bfff, 0.16);

        particle.setDepth(7);
        glow.setDepth(6);

        this.tweens.add({
            targets: [particle, glow],
            y: y - Phaser.Math.Between(45, 100),
            alpha: 0,
            duration: Phaser.Math.Between(2200, 3800),
            ease: 'Sine.easeOut',
            onComplete: () => {
                particle.destroy();
                glow.destroy();
            }
        });
    }

    // =================================================
    // TITLE
    // =================================================

    createTitle(width) {
        this.add.text(
            width / 2,
            45,
            'UPDRAFT: THE SIGNAL RUN',
            {
                fontFamily: 'Arial',
                fontSize: '27px',
                fontStyle: 'bold',
                color: '#ffffff',
                letterSpacing: 3
            }
        ).setOrigin(0.5).setDepth(10);

        this.add.text(
            width / 2,
            80,
            'THE SKY IS CALLING',
            {
                fontFamily: 'Arial',
                fontSize: '12px',
                color: '#82dfff',
                letterSpacing: 5
            }
        ).setOrigin(0.5).setDepth(10);
    }
}

const config = {
    type: Phaser.AUTO,
    width: 960,
    height: 540,
    parent: 'app',
    backgroundColor: '#07182b',

    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },

    scene: [BootScene]
};

export function startGame(onReady) {
    startupReadyCallback = onReady;

    try {
        return new Phaser.Game(config);
    } catch (error) {
        startupReadyCallback = null;
        throw error;
    }
}
