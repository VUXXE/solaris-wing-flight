// DOM overlay screens: Title mission briefing, Pause modal, and Sortie Debrief / Crash Diagnosis.
import { MISSIONS } from '../config.js';

export function createScreensController(callbacks) {
  const titleEl = document.getElementById('title-overlay');
  const pauseEl = document.getElementById('pause-overlay');
  const debriefEl = document.getElementById('debrief-overlay');
  const controlsPill = document.getElementById('controls-pill');

  const missionListEl = document.getElementById('mission-list');
  const pauseMissionTitle = document.getElementById('pause-mission-title');
  const btnMute = document.getElementById('btn-mute');

  const debriefTag = document.getElementById('debrief-tag');
  const debriefTitle = document.getElementById('debrief-title');
  const debriefGrade = document.getElementById('debrief-grade');
  const debriefSummary = document.getElementById('debrief-summary');
  const debriefStats = document.getElementById('debrief-stats');
  const debriefPills = document.getElementById('debrief-mission-pills');

  let selectedMissionId = MISSIONS[0].id;

  function renderMissionCards() {
    missionListEl.innerHTML = '';
    for (let i = 0; i < MISSIONS.length; i += 1) {
      const m = MISSIONS[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mission-item${m.id === selectedMissionId ? ' active' : ''}`;
      btn.innerHTML = `
        <div class="mission-row">
          <span class="mission-name">${m.title}</span>
          <span class="mission-tag">${m.tag}</span>
        </div>
        <div class="mission-desc">${m.summary}</div>
      `;
      btn.addEventListener('click', () => {
        selectedMissionId = m.id;
        renderMissionCards();
        callbacks.onSelectMission(m.id);
      });
      missionListEl.appendChild(btn);
    }
  }

  document.getElementById('btn-launch').addEventListener('click', () => {
    callbacks.onLaunch(selectedMissionId);
  });
  document.getElementById('btn-resume').addEventListener('click', callbacks.onResume);
  document.getElementById('btn-camera').addEventListener('click', callbacks.onCycleCamera);
  btnMute.addEventListener('click', () => {
    const muted = callbacks.onToggleMute();
    btnMute.textContent = `AUDIO: ${muted ? 'OFF' : 'ON'} (M)`;
  });
  document.getElementById('btn-restart').addEventListener('click', callbacks.onRestart);
  document.getElementById('btn-menu').addEventListener('click', callbacks.onMenu);
  document.getElementById('btn-fly-again').addEventListener('click', callbacks.onRestart);
  document.getElementById('btn-next-mission').addEventListener('click', () => {
    const idx = MISSIONS.findIndex((m) => m.id === selectedMissionId);
    const next = MISSIONS[(idx + 1) % MISSIONS.length];
    selectedMissionId = next.id;
    renderMissionCards();
    callbacks.onLaunch(next.id);
  });
  document.getElementById('btn-debrief-menu').addEventListener('click', callbacks.onMenu);

  renderMissionCards();

  function setScreen(name, data = {}) {
    titleEl.classList.toggle('hidden', name !== 'title');
    pauseEl.classList.toggle('hidden', name !== 'pause');
    debriefEl.classList.toggle('hidden', name !== 'debrief');
    controlsPill.classList.toggle('hidden', name !== 'play' || Boolean(data.hideControlsPill));

    if (name === 'pause' && data.mission) {
      pauseMissionTitle.textContent = data.mission.title;
      btnMute.textContent = `AUDIO: ${data.muted ? 'OFF' : 'ON'} (M)`;
    }

    if (name === 'debrief' && data.ms && data.ac) {
      const { ms, ac } = data;
      selectedMissionId = ms.mission.id;
      const isCrash = ac.crashed;
      debriefTag.textContent = isCrash ? 'AIRFRAME LOST' : 'SORTIE COMPLETE';
      debriefTag.className = `eyebrow${isCrash ? ' danger' : ''}`;
      debriefTitle.textContent = isCrash ? ms.mission.title : `${ms.mission.title} — Cleared`;
      debriefGrade.textContent = ms.grade ?? (isCrash ? 'F' : 'A');
      debriefGrade.className = `grade-badge${isCrash ? ' fail' : ''}`;
      debriefSummary.textContent = ms.summary;

      const doneObj = ms.objectives.filter((o) => o.cleared).length;
      const stats = [
        ['SCORE', String(ms.score)],
        ['OBJECTIVES', `${doneObj} / ${ms.objectives.length}`],
        ['TOUCHDOWN', ac.lastTouchdownFpm !== null ? `${ac.lastTouchdownFpm} FPM` : 'N/A'],
        ['FUEL / HULL', `${Math.round(ac.fuel)}% / ${Math.round(ac.hull)}%`],
      ];
      debriefStats.innerHTML = stats
        .map(([k, v]) => `<div class="stat-cell"><div class="stat-k">${k}</div><div class="stat-v">${v}</div></div>`)
        .join('');

      debriefPills.innerHTML = '';
      for (let i = 0; i < MISSIONS.length; i += 1) {
        const m = MISSIONS[i];
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `debrief-pill${m.id === ms.mission.id ? ' active' : ''}`;
        pill.textContent = m.title;
        pill.addEventListener('click', () => {
          selectedMissionId = m.id;
          renderMissionCards();
          callbacks.onLaunch(m.id);
        });
        debriefPills.appendChild(pill);
      }
    }
  }

  return {
    get selectedMissionId() { return selectedMissionId; },
    setScreen,
  };
}
