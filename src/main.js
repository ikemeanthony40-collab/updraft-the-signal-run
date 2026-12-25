
import Phaser from 'phaser';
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

function colourToCSS(colour) {
    return '#' + colour.toString(16).padStart(6, '0');
}

class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    create() {
        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor('#07182b');

        this.beacons = [];
        this.competitors = [];
        this.audioContext = null;

        this.gameStarted = false;
        this.stageEnding = false;
        this.navigationOpen = false;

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

        this.time.addEvent({
            delay: 250,
            loop: true,
            callback: () => this.createParticle(width, height)
        });

        this.cursors = this.input.keyboard.createCursorKeys();

        this.keys = this.input.keyboard.addKeys({
            W: Phaser.Input.Keyboard.KeyCodes.W,
            A: Phaser.Input.Keyboard.KeyCodes.A,
            S: Phaser.Input.Keyboard.KeyCodes.S,
            D: Phaser.Input.Keyboard.KeyCodes.D
        });

        this.input.once('pointerdown', () => this.unlockAudio());

        this.input.keyboard.on('keydown', () => {
            this.unlockAudio();
        });

        this.createSetupOverlay();

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            if (this.uiRoot) this.uiRoot.remove();
        });
    }

    // =================================================
    // STORAGE AND PILOT PROFILES
    // =================================================

    loadProfiles() {
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved ? JSON.parse(saved) : {};
        } catch (error) {
            console.warn('Could not load pilot records:', error);
            return {};
        }
    }

    saveProfiles() {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(this.profiles)
            );
        } catch (error) {
            console.warn('Could not save pilot records:', error);
        }
    }

    getProfileKey(name) {
        return name.trim().toLowerCase();
    }

    getOrCreateProfile(name) {
        const key = this.getProfileKey(name);

        if (!this.profiles[key]) {
            this.profiles[key] = {
                name,
                competitions: 0,
                totalPoints: 0,
                totalBeacons: 0,
                totalStageWins: 0,
                championshipTitles: 0,
                secondPlaces: 0,
                thirdPlaces: 0,
                trophies: 0,
                highestScore: 0,
                aiTotals: {
                    'ORBIT-7': { points: 0, beacons: 0, wins: 0 },
                    'VERDANT-9': { points: 0, beacons: 0, wins: 0 }
                },
                history: []
            };
        }

        this.profiles[key].name = name;

        return this.profiles[key];
    }

    getProfile(name) {
        return this.profiles[this.getProfileKey(name)] || null;
    }

    resetAllRecords() {
        const confirmed = window.confirm(
            'RESET ALL RECORDS?\n\n' +
            'This will permanently erase every saved pilot profile, ' +
            'competition result, AI record and trophy from this browser.\n\n' +
            'This action cannot be undone.'
        );

        if (!confirmed) return;

        this.profiles = {};

        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            console.warn('Could not clear saved records:', error);
        }

        this.renderSetupOverlay();

        window.alert('All saved records have been reset.');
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
            112,
            'MENU  ☰',
            {
                fontFamily: 'Arial',
                fontSize: '13px',
                fontStyle: 'bold',
                color: '#8eeeff',
                backgroundColor: '#123d59',
                padding: { x: 13, y: 9 }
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

        this.showResultsOverlay(
            'FLIGHT PAUSED',
            'Your flight has been paused.\n\n' +
            'Your current scores and collected beacons are preserved.',
            [
                {
                    label: 'CONTINUE FLIGHT',
                    callback: () => {
                        this.navigationOpen = false;
                        this.uiRoot.style.display = 'none';
                        this.gameStarted = true;
                    }
                },
                {
                    label: 'END GAME',
                    callback: () => {
                        this.navigationOpen = false;
                        this.endGame();
                    }
                },
                {
                    label: 'BACK TO HOME',
                    callback: () => {
                        this.navigationOpen = false;
                        this.endCompetition();
                        this.showStageSelection();
                    }
                }
            ],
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

        this.uiRoot = document.createElement('div');

        this.uiRoot.style.cssText = `
            position:absolute;
            inset:0;
            z-index:100;
            display:flex;
            align-items:center;
            justify-content:center;
            padding:16px;
            box-sizing:border-box;
            background:rgba(3,12,27,0.88);
            font-family:Arial,sans-serif;
        `;

        parent.appendChild(this.uiRoot);

        this.renderSetupOverlay();
    }

    createPanel() {
        const panel = document.createElement('div');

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

        const title = document.createElement('h2');
        title.textContent = 'UPDRAFT: THE SIGNAL RUN';
        title.style.cssText =
            'color:#73eaff;margin:0 0 10px;font-size:23px;';

        const description = document.createElement('p');
        description.textContent =
            'Choose your pilot name and flight mode.';
        description.style.cssText =
            'color:#c5dce9;font-size:14px;line-height:1.6;';

        const nameLabel = document.createElement('label');
        nameLabel.textContent = 'PILOT NAME';
        nameLabel.style.cssText =
            'display:block;text-align:left;margin:18px 0 7px;font-size:12px;font-weight:bold;color:#8eeeff;';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.maxLength = 16;
        nameInput.placeholder = 'Enter your pilot name';
        nameInput.value = this.playerName || 'PILOT';

        nameInput.style.cssText = `
            width:100%;
            box-sizing:border-box;
            padding:12px;
            border-radius:7px;
            border:1px solid #3c9dbb;
            background:#071b2d;
            color:white;
            font-size:16px;
        `;

        const profileInfo = document.createElement('p');
        profileInfo.style.cssText =
            'min-height:35px;text-align:left;color:#9bd9ec;font-size:11px;line-height:1.5;margin:9px 0;';

        this.updateProfileDisplay(nameInput.value, profileInfo);

        nameInput.addEventListener('input', () => {
            this.updateProfileDisplay(nameInput.value, profileInfo);
        });

        const modeLabel = document.createElement('label');
        modeLabel.textContent = 'FLIGHT MODE';
        modeLabel.style.cssText =
            'display:block;text-align:left;margin:15px 0 7px;font-size:12px;font-weight:bold;color:#8eeeff;';

        const modeButton = this.makeButton(
            this.flightMode === 'automated'
                ? 'MODE: AUTOMATED'
                : 'MODE: MANUAL',
            () => {
                this.flightMode =
                    this.flightMode === 'automated'
                        ? 'manual'
                        : 'automated';

                modeButton.textContent =
                    this.flightMode === 'automated'
                        ? 'MODE: AUTOMATED'
                        : 'MODE: MANUAL';

                modeDescription.textContent =
                    this.flightMode === 'automated'
                        ? 'All 10 stages play automatically in sequence.'
                        : 'Choose any stage, replay stages and build your trophy record.';

                stageLabel.style.display =
                    this.flightMode === 'manual' ? 'block' : 'none';

                stageSelect.style.display =
                    this.flightMode === 'manual' ? 'block' : 'none';
            }
        );

        modeButton.style.background =
            'linear-gradient(90deg,#146a91,#16466d)';

        const modeDescription = document.createElement('p');
        modeDescription.textContent =
            this.flightMode === 'automated'
                ? 'All 10 stages play automatically in sequence.'
                : 'Choose any stage, replay stages and build your trophy record.';

        modeDescription.style.cssText =
            'font-size:11px;color:#a8cbdc;line-height:1.5;text-align:left;';

        const stageLabel = document.createElement('label');
        stageLabel.textContent = 'SELECT YOUR STARTING STAGE';
        stageLabel.style.cssText =
            'display:block;text-align:left;margin:15px 0 7px;font-size:12px;font-weight:bold;color:#8eeeff;';

        const stageSelect = document.createElement('select');

        stageSelect.style.cssText = `
            width:100%;
            box-sizing:border-box;
            padding:12px;
            border-radius:7px;
            border:1px solid #3c9dbb;
            background:#071b2d;
            color:white;
            font-size:14px;
        `;

        STAGES.forEach((stage, index) => {
            const option = document.createElement('option');
            option.value = String(index);
            option.textContent =
                'STAGE ' + (index + 1) + ' — ' + stage.name;
            stageSelect.appendChild(option);
        });

        stageSelect.value = String(this.selectedStageIndex);

        stageLabel.style.display =
            this.flightMode === 'manual' ? 'block' : 'none';

        stageSelect.style.display =
            this.flightMode === 'manual' ? 'block' : 'none';

        const controls = document.createElement('p');
        controls.textContent = 'CONTROLS: W A S D or ARROW KEYS';
        controls.style.cssText =
            'font-size:11px;color:#9bb9ca;margin-top:17px;';

        const startButton = this.makeButton('START FLIGHT', () => {
            this.selectedStageIndex = Number(stageSelect.value);
            this.beginGame(nameInput.value);
        });

        const resetButton = this.makeButton(
            'RESET ALL RECORDS',
            () => this.resetAllRecords()
        );

        resetButton.style.background =
            'linear-gradient(90deg,#7c3030,#51202c)';
        resetButton.style.borderColor = '#ff8585';


        const profileButton = this.makeButton(
            'VIEW PILOT PROFILE',
            () => this.showPilotProfile(nameInput.value)
        );

        profileButton.style.background =
            'linear-gradient(90deg,#146a91,#16466d)';

        panel.append(
            title,
            description,
            nameLabel,
            nameInput,
            profileInfo,
            profileButton,
            modeLabel,
            modeButton,
            modeDescription,
            stageLabel,
            stageSelect,
            controls,
            startButton,
            resetButton
        );


        this.uiRoot.appendChild(panel);

        this.uiNameInput = nameInput;
        this.uiStageSelect = stageSelect;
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

        buttons.forEach(item => {
            panel.appendChild(
                this.makeButton(item.label, item.callback)
            );
        });

        if (includeCancel) {
            const cancelButton = this.makeButton(
                'CANCEL — CONTINUE FLIGHT',
                () => {
                    this.navigationOpen = false;
                    this.uiRoot.style.display = 'none';
                    this.gameStarted = true;
                }
            );

            cancelButton.style.background =
                'linear-gradient(90deg,#475569,#26384c)';

            panel.appendChild(cancelButton);
        } else {
            const homeButton = this.makeButton(
                'BACK TO HOME',
                () => this.showStageSelection()
            );

            homeButton.style.background =
                'linear-gradient(90deg,#475569,#26384c)';

            panel.appendChild(homeButton);

            const exitButton = this.makeButton(
                'EXIT GAME',
                () => window.location.reload()
            );

            exitButton.style.background =
                'linear-gradient(90deg,#8b3030,#521c2b)';
            exitButton.style.borderColor = '#ff8585';

            panel.appendChild(exitButton);
        }

        this.uiRoot.appendChild(panel);
        this.uiRoot.style.display = 'flex';
    }

    // =================================================
    // COMPETITION MANAGEMENT
    // =================================================

    beginGame(name) {
        this.unlockAudio();

        this.playerName =
            name.trim().replace(/[<>]/g, '').slice(0, 16) || 'PILOT';

        this.competitionSaved = false;

        this.competition = {
            pilotName: this.playerName,
            mode: this.flightMode,
            startedAt: new Date().toISOString(),
            completedStages: [],
            stageWins: {
                [this.playerName]: 0,
                'ORBIT-7': 0,
                'VERDANT-9': 0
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

        this.currentStageIndex =
            this.flightMode === 'automated'
                ? 0
                : this.selectedStageIndex;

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
        if (!this.competition) return;

        if (this.competition.completedStages.includes(this.currentStageIndex)) {
            // A replay is recorded as a new result, but the stage index
            // remains available for history and trophy calculations.
        }

        const winningScore = standings[0].stageScore;

        const winners = standings.filter(
            competitor => competitor.stageScore === winningScore
        );

        winners.forEach(winner => {
            winner.stageWins++;

            this.competition.stageWins[winner.competitorName] =
                (this.competition.stageWins[winner.competitorName] || 0) + 1;
        });

        this.competition.completedStages.push(this.currentStageIndex);

        const result = {
            stage: this.currentStageIndex + 1,
            stageName: stage.name,
            winners: winners.map(winner => winner.competitorName),
            standings: standings.map(competitor => ({
                name: competitor.competitorName,
                points: competitor.stageScore,
                beacons: competitor.stageCollected
            })),
            date: new Date().toISOString()
        };

        this.competition.stageHistory.push(result);

        const profile = this.getOrCreateProfile(this.playerName);

        profile.totalStageWins =
            (profile.totalStageWins || 0) +
            winners.filter(winner => winner === this.player).length;

        profile.trophies =
            (profile.trophies || 0) +
            winners.filter(winner => winner === this.player).length;

        profile.totalPoints += this.player.stageScore;
        profile.totalBeacons += this.player.stageCollected;
        profile.highestScore = Math.max(
            profile.highestScore,
            this.player.score
        );

        ['ORBIT-7', 'VERDANT-9'].forEach(name => {
            const rival = this.competitors.find(
                competitor => competitor.competitorName === name
            );

            if (!profile.aiTotals[name]) {
                profile.aiTotals[name] = {
                    points: 0,
                    beacons: 0,
                    wins: 0
                };
            }

            profile.aiTotals[name].points += rival.stageScore;
            profile.aiTotals[name].beacons += rival.stageCollected;

            if (winners.includes(rival)) {
                profile.aiTotals[name].wins++;
            }
        });

        profile.history.push(result);

        this.saveProfiles();
    }


    endCompetition() {
        if (!this.competition || this.competitionSaved) return;

        const profile = this.getOrCreateProfile(this.playerName);

        profile.competitions++;
        profile.history = profile.history || [];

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

        const completedStageTen =
            this.competition.completedStages.includes(9);

        if (
            completedStageTen &&
            playerPosition === 0
        ) {
            profile.championshipTitles++;
        }

        if (playerPosition === 1) profile.secondPlaces++;
        if (playerPosition === 2) profile.thirdPlaces++;

        const summary = {
            pilotName: this.playerName,
            mode: this.competition.mode,
            points: this.player.score,
            beacons: this.player.collected,
            stageWins: this.player.stageWins,
            completedStages: this.competition.completedStages.length,
            finalPosition: playerPosition + 1,
            date: new Date().toISOString(),
            standings: finalStandings.map(competitor => ({
                name: competitor.competitorName,
                points: competitor.score,
                beacons: competitor.collected,
                stageWins: competitor.stageWins
            }))
        };

        profile.competitionsHistory =
            profile.competitionsHistory || [];

        profile.competitionsHistory.push(summary);

        this.saveProfiles();

        this.competitionSaved = true;
        this.competition.ended = true;

        return finalStandings;
    }


    endGame() {
        this.cancelPendingTransition();

        this.gameStarted = false;
        this.stageEnding = true;
        this.navigationOpen = false;

        const standings = this.endCompetition() ||
            [...this.competitors].sort((a, b) => b.score - a.score);

        const lines = standings.map((competitor, index) =>
            (index + 1) + '. ' +
            competitor.competitorName +
            ' — ' + competitor.score +
            ' PTS — ' +
            competitor.stageWins +
            ' STAGE WINS'
        );

        this.showResultsOverlay(
            'GAME ENDED',
            'YOUR COMPETITION HAS ENDED.\n\n' +
            'FINAL STANDINGS\n\n' +
            lines.join('\n') +
            '\n\nYour results have been saved.',
            [
                {
                    label: 'NEW GAME',
                    callback: () => {
                        this.showStageSelection();
                    }
                }
            ]
        );
    }

    showStageSelection() {
        this.cancelPendingTransition();

        this.gameStarted = false;
        this.stageEnding = false;
        this.navigationOpen = false;

        if (this.competition && !this.competitionSaved) {
            this.endCompetition();
        }

        this.beacons.forEach(beacon => {
            if (beacon.visual && beacon.visual.active) {
                this.tweens.killTweensOf(beacon.visual);
                beacon.visual.destroy();
            }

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

        this.uiRoot.replaceChildren();

        const panel = this.createPanel();

        const title = document.createElement('h2');
        title.textContent = 'SELECT YOUR NEXT STAGE';
        title.style.cssText =
            'color:#73eaff;margin:0 0 12px;font-size:21px;';

        const description = document.createElement('p');
        description.textContent =
            'Choose any stage. Your competition scores and trophy count will continue accumulating.';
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
                ' — ' + stage.name +
                ' (' + stage.beacons + ' BEACONS)';
            select.appendChild(option);
        });

        select.value = String(this.currentStageIndex);

        panel.append(title, description, select);

        panel.appendChild(
            this.makeButton('START SELECTED STAGE', () => {
                this.currentStageIndex = Number(select.value);
                this.startStage(this.currentStageIndex);
                this.uiRoot.style.display = 'none';
            })
        );

        panel.appendChild(
            this.makeButton('END GAME', () => this.endGame())
        );

        panel.appendChild(
            this.makeButton('BACK TO HOME', () => {
                this.endCompetition();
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

        // Hide setup, results and selection screens.
        if (this.uiRoot) {
            this.uiRoot.style.display = 'none';
        }

        this.navigationOpen = false;
        this.stageEnding = false;
        this.gameStarted = true;

        // Remove old beacons and their animations.
        this.beacons.forEach(beacon => {
            if (beacon.visual && beacon.visual.active) {
                this.tweens.killTweensOf(beacon.visual);
                beacon.visual.destroy();
            }
        });

        this.beacons = [];

        // Reset stage-specific competitor statistics.
        // Preserve cumulative scores and trophies.
        this.competitors.forEach(competitor => {
            competitor.isCollecting = false;
            competitor.velocityX = 0;
            competitor.velocityY = 0;
            competitor.stageScore = 0;
            competitor.stageCollected = 0;
        });

        const width = this.scale.width;
        const height = this.scale.height;

        this.player.setPosition(width * 0.50, height * 0.62);
        this.rivalOne.setPosition(width * 0.23, height * 0.31);
        this.rivalTwo.setPosition(width * 0.77, height * 0.31);
        // Give each AI rival a fresh behaviour profile for this stage.
        this.configureRivalAI(this.rivalOne, 'aggressive');
        this.configureRivalAI(this.rivalTwo, 'tactical');

        this.player.rotation = 0;
        this.rivalOne.rotation = 0;
        this.rivalTwo.rotation = 0;

        this.playerVelocityX = 0;
        this.playerVelocityY = 0;

        // Generate the correct number of beacons.
        this.createBeacons(width, height, stage.beacons);

        // Display the selected stage information.
        this.messageText.setText(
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

        const stage = STAGES[this.currentStageIndex];

        const standings = [...this.competitors].sort(
            (a, b) => b.stageScore - a.stageScore
        );

        const winningScore = standings[0].stageScore;

        const winners = standings.filter(
            competitor => competitor.stageScore === winningScore
        );

        this.recordStageResult(stage, standings);

        this.messageText.setText(
            'STAGE ' + (this.currentStageIndex + 1) + ' COMPLETE!'
        );

        // Automated mode progresses through the stages.
        if (
            this.flightMode === 'automated' &&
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
                ' — ' + stage.name +
                '\n\n🏆 TROPHY WINNER: ' + winnerText +
                '\n\nSTAGE STANDINGS\n\n' +
                standings.map((competitor, index) =>
                    (index + 1) + '. ' +
                    competitor.competitorName +
                    ' — ' + competitor.stageScore + ' PTS'
                ).join('\n') +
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

        // Stage 10 ends the championship in either mode.
        if (this.currentStageIndex === STAGES.length - 1) {
            this.showChampionshipFinal();
            return;
        }

        // Manual mode allows the player to select another stage.
        if (this.flightMode === 'manual') {
            this.showResultsOverlay(
                'STAGE TROPHY AWARDED!',
                'STAGE ' + (this.currentStageIndex + 1) +
                ' — ' + stage.name +
                '\n\n🏆 TROPHY WINNER: ' +
                winners.map(winner => winner.competitorName).join(', ') +
                '\n\nSTAGE STANDINGS\n\n' +
                standings.map((competitor, index) =>
                    (index + 1) + '. ' +
                    competitor.competitorName +
                    ' — ' + competitor.stageScore + ' PTS'
                ).join('\n'),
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

        this.showChampionshipFinal();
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
            '🏆 GRAND CHAMPION',
            '🥈 RUNNER-UP',
            '🥉 THIRD PLACE'
        ];

        const lines = standings.map((competitor, index) =>
            awards[index] + '\n' +
            competitor.competitorName +
            '\nStage victories: ' + competitor.stageWins +
            '\nTotal points: ' + competitor.score +
            '\nBeacons collected: ' + competitor.collected
        );

        this.endCompetition();

        this.showResultsOverlay(
            'CHAMPIONSHIP COMPLETE!',
            'THE FINAL CHAMPIONSHIP RESULTS\n\n' +
            lines.join('\n\n') +
            '\n\nRANKING RULES\n' +
            '1. Most stage victories\n' +
            '2. Highest cumulative points\n' +
            '3. Most beacons collected\n\n' +
            'Your pilot record and trophy history have been saved.',
            [
                {
                    label: 'NEW CHAMPIONSHIP',
                    callback: () => this.showStageSelection()
                }
            ]
        );

        this.gameStarted = false;
    }

    // =================================================
    // COMPETITORS
    // =================================================

    createCompetitors(width, height) {
        this.player = this.createSaucer(
            width * 0.50, height * 0.62, 0x8B35D6, 'PILOT'
        );

        this.rivalOne = this.createSaucer(
            width * 0.23, height * 0.31, 0xffb347, 'ORBIT-7'
        );

        this.rivalTwo = this.createSaucer(
            width * 0.77, height * 0.31, 0x56e58d, 'VERDANT-9'
        );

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

        this.tweens.add({
            targets: glow,
            alpha: { from: 0.08, to: 0.22 },
            scale: { from: 0.9, to: 1.15 },
            duration: 900,
            yoyo: true,
            repeat: -1
        });

        this.tweens.add({
            targets: [ventGlow, ventInner],
            alpha: { from: 0.4, to: 1 },
            scale: { from: 0.85, to: 1.25 },
            duration: 450,
            yoyo: true,
            repeat: -1
        });

        lights.forEach((light, index) => {
            this.tweens.add({
                targets: light,
                alpha: { from: 0.35, to: 1 },
                scale: { from: 0.8, to: 1.35 },
                duration: 500 + index * 45,
                yoyo: true,
                repeat: -1
            });
        });

        return saucer;
    }

    // =================================================
    // PLAYER MOVEMENT
    // =================================================


    updatePlayer() {
        if (this.player.isCollecting) return;

        let horizontal = 0;
        let vertical = 0;

        if (this.cursors.left.isDown || this.keys.A.isDown) horizontal = -1;
        if (this.cursors.right.isDown || this.keys.D.isDown) horizontal = 1;
        if (this.cursors.up.isDown || this.keys.W.isDown) vertical = -1;
        if (this.cursors.down.isDown || this.keys.S.isDown) vertical = 1;

        // Prevent diagonal movement from being faster.
        const inputLength = Math.hypot(horizontal, vertical);

        if (inputLength > 0) {
            horizontal /= inputLength;
            vertical /= inputLength;
        }

        this.playerVelocityX += horizontal * 0.35;
        this.playerVelocityY += vertical * 0.25;
        this.applyBeaconAssistance();

        this.applyBoundaryAssistance();

        this.applyWind();

        this.playerVelocityX *= 0.91;
        this.playerVelocityY *= 0.94;

        this.playerVelocityX = Phaser.Math.Clamp(
            this.playerVelocityX, -5, 5
        );

        this.playerVelocityY = Phaser.Math.Clamp(
            this.playerVelocityY, -3.5, 3.5
        );

        this.player.x += this.playerVelocityX;
        this.player.y += this.playerVelocityY;

        this.keepSaucerInBounds(this.player);

        this.player.rotation = Phaser.Math.Linear(
            this.player.rotation,
            this.playerVelocityX * 0.055,
            0.12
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
    updateRival(rival) {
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

            // Give different beacons slightly different strategic
            // preferences. These preferences vary between stages.
            const beaconPreference =
                1 +
                Math.sin(
                    (index + 1) * 1.618 +
                    style.preferencePhase
                ) * style.preferenceStrength;

            let targetScore = distance * beaconPreference;

            // Prefer the current target slightly to prevent
            // unnecessary switching between nearby beacons.
            if (beacon === rival.aiTarget) {
                targetScore *= style.targetStickiness;
            }

            // ORBIT-7: aggressive competitor.
            // It is more willing to contest opportunities
            // that other competitors are approaching.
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
                        const pressure =
                            (170 - otherDistance) / 170;

                        targetScore *=
                            1 -
                            style.contestDrive * pressure;
                    }
                });
            }

            // VERDANT-9: tactical competitor.
            // It considers how close other competitors are
            // before choosing a beacon.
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
                        const pressure =
                            (180 - otherDistance) / 180;

                        targetScore +=
                            pressure *
                            65 *
                            style.tacticalAwareness;
                    }
                });
            }

            if (targetScore < bestTargetScore) {
                bestTargetScore = targetScore;
                target = beacon;
            }
        });

        // Immediately choose another target if none remain available.
        rival.aiTarget = target;

        if (!target) return;

        // Calculate the direct direction towards the target.
        const directAngle = Phaser.Math.Angle.Between(
            rival.x,
            rival.y,
            target.visual.x,
            target.visual.y
        );

        const time = this.time.now / 1000;

        // Continuously vary the approach direction.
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

        // Use the same acceleration limits as the human pilot.
        rival.velocityX += Math.cos(approachAngle) * 0.35;
        rival.velocityY += Math.sin(approachAngle) * 0.25;

        // Apply the same wind opportunities as the human pilot.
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
                    zone.forceX * strength * 0.045;

                rival.velocityY +=
                    zone.forceY * strength * 0.045;
            }
        });

        // Equal friction.
        rival.velocityX *= 0.91;
        rival.velocityY *= 0.94;

        // Equal maximum speed.
        rival.velocityX = Phaser.Math.Clamp(
            rival.velocityX,
            -5,
            5
        );

        rival.velocityY = Phaser.Math.Clamp(
            rival.velocityY,
            -3.5,
            3.5
        );

        rival.x += rival.velocityX;
        rival.y += rival.velocityY;

        this.keepSaucerInBounds(rival);

        rival.rotation = Phaser.Math.Linear(
            rival.rotation,
            rival.velocityX * 0.055,
            0.12
        );
    }


    keepSaucerInBounds(saucer) {
        saucer.x = Phaser.Math.Clamp(saucer.x, 65, this.scale.width - 65);
        saucer.y = Phaser.Math.Clamp(saucer.y, 120, this.scale.height - 75);
    }
    applyBoundaryAssistance() {
        const margin = 90;
        const strength = 0.055;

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
    applyWind() {
        this.windZones.forEach(zone => {
            const distance = Phaser.Math.Distance.Between(
                this.player.x, this.player.y, zone.x, zone.y
            );

            if (distance < zone.radius) {
                const strength = 1 - distance / zone.radius;

                this.playerVelocityX += zone.forceX * strength * 0.045;
                this.playerVelocityY += zone.forceY * strength * 0.045;
            }
        });
    }
    applyBeaconAssistance() {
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

        if (!nearestBeacon || nearestDistance > 150) return;

        const angle = Phaser.Math.Angle.Between(
            this.player.x,
            this.player.y + 16,
            nearestBeacon.visual.x,
            nearestBeacon.visual.y
        );

        const strength = (1 - nearestDistance / 150) * 0.035;

        this.playerVelocityX += Math.cos(angle) * strength;
        this.playerVelocityY += Math.sin(angle) * strength;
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

            this.tweens.add({
                targets: visual,
                y: y - 9,
                duration: 1100 + index * 50,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            });

            this.tweens.add({
                targets: outerGlow,
                alpha: { from: 0.2, to: 0.75 },
                scale: { from: 0.85, to: 1.35 },
                duration: 900 + index * 35,
                yoyo: true,
                repeat: -1
            });

            this.beacons.push({
                visual,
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

        this.tweens.killTweensOf(beacon.visual);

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
                if (!beacon.visual || !beacon.visual.active) return;

                beacon.collected = true;
                beacon.collecting = false;

                beacon.visual.destroy();

                competitor.score += beacon.points;
                competitor.collected += 1;
                competitor.stageScore += beacon.points;
                competitor.stageCollected += 1;
                competitor.isCollecting = false;

                this.updateLeaderboard();

                const collectionMessage =
                    competitor.competitorName +
                    ' ABSORBED A BEACON! +' + beacon.points;

                this.messageText.setText(collectionMessage);

                this.checkStageCompletion();

                // Clear this notification after 2 seconds,
                // but never erase a newer message or winner announcement.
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
        // Compact stage information — top left.
        this.stageText = this.add.text(
            25, 14, '', {
                fontFamily: 'Arial',
                fontSize: '10px',
                fontStyle: 'bold',
                color: '#75eaff',
                stroke: '#07182b',
                strokeThickness: 3,
                lineSpacing: 4
            }
        ).setDepth(30);

        // Smaller leaderboard — extreme top right.
        this.scoreText = this.add.text(
            700, 12, '', {
                fontFamily: 'Arial',
                fontSize: '9px',
                fontStyle: 'bold',
                color: '#ffffff',
                stroke: '#07182b',
                strokeThickness: 2,
                lineSpacing: 4
            }
        ).setDepth(30);
        // Subtle background behind the leaderboard.
        this.leaderboardPanel = this.add.rectangle(
            695, 7, 250, 95, 0x06182b, 0.65
        ).setOrigin(0, 0).setDepth(29);

        // Smaller collection notifications.
        this.messageText = this.add.text(
            this.scale.width / 2,
            this.scale.height - 25,
            '',
            {
                fontFamily: 'Arial',
                fontSize: '12px',
                fontStyle: 'bold',
                color: '#aaffff',
                stroke: '#07182b',
                strokeThickness: 3,
                align: 'center'
            }
        ).setOrigin(0.5).setDepth(35);

        this.updateLeaderboard();
    }


    updateLeaderboard() {
        if (!this.scoreText || !this.competitors.length) return;

        const stage = STAGES[this.currentStageIndex];

        if (this.stageText) {
            this.stageText.setText(
                'UPDRAFT: THE SIGNAL RUN' +
                '\nSTAGE ' + (this.currentStageIndex + 1) +
                ' — ' + stage.name.toUpperCase() +
                '\n' + stage.points + ' PTS PER BEACON'
            );
        }

        const lines = this.competitors.map(competitor => {
            return competitor.competitorName +
                '  ' + competitor.score +
                ' PTS  |  ' + competitor.collected +
                ' B  |  ' + competitor.stageWins + ' T';
        });

        this.scoreText.setText(
            'LEADERBOARD\n' + lines.join('\n')
        );
    }

    // =================================================
    // MAIN UPDATE
    // =================================================

    update() {
        if (!this.gameStarted || this.stageEnding) return;

        if (!this.player || !this.windZones) return;

        this.updatePlayer();

        this.updateRival(this.rivalOne);
        this.updateRival(this.rivalTwo);

        this.competitors.forEach(competitor => {
            competitor.nameLabel.setPosition(
                competitor.x,
                competitor.y - 43
            );
        });

        this.updateCollection();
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

            this.add.text(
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

            this.tweens.add({
                targets: [star, glow],
                alpha: { from: 1, to: 0.2 },
                duration: Phaser.Math.Between(650, 1500),
                yoyo: true,
                repeat: -1,
                delay: Phaser.Math.Between(0, 1200)
            });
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

            this.tweens.add({
                targets: cloud,
                x: x + 65,
                duration: 4500 + index * 700,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            });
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

        this.tweens.add({
            targets: island,
            y: y - 8,
            duration: 2600 + Math.random() * 1000,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });
    }

    // =================================================
    // ATMOSPHERIC PARTICLES
    // =================================================

    createParticles(width, height) {
        for (let i = 0; i < 18; i++) {
            this.createParticle(width, height);
        }
    }

    createParticle(width, height) {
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

new Phaser.Game(config);
