import { getEquipmentSkill, getRarityInfo } from '../config.js';
import { BOON_POOL } from '../data/boons.js';

export function createEquipmentIcon(isSword, className = 'chest-slot-icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add(className);

  const addPath = (d) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  };

  if (isSword) {
    // Broadsword icon
    addPath('M14.5 17.5L3 6V3h3l11.5 11.5');
    addPath('M13 19l6-6');
    addPath('M16 16l4 4');
    addPath('M19 21l2-2');
  } else {
    // Armor / cuirass icon
    addPath('M8 3l4 2 4-2 4 3-2 4v9l-6 2-6-2v-9L4 6l4-3z');
    addPath('M12 5v16');
  }
  return svg;
}

export class MenuController {
  constructor(dom) {
    this.dom = dom;
    this.toastTimer = 0;
    this._energyFlashTimer = null;
    this._statusPrevControlsEnabled = true;
  }

  updateToast(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0 && this.dom.toastEl) {
        this.dom.toastEl.classList.remove('visible');
      }
    }
  }

  showToast(text, duration = 1.6) {
    if (!this.dom.toastEl) return;
    this.dom.toastEl.textContent = text;
    this.dom.toastEl.classList.add('visible');
    this.toastTimer = duration;
  }

  updateHud(player) {
    const pct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.dom.hpFill.style.width = `${pct}%`;
    this.dom.hpText.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const energyPct = (player.getEnergyFraction() * 100).toFixed(1);
    this.dom.energyFill.style.width = `${energyPct}%`;
    this.dom.energyGhost.style.width = `${energyPct}%`;
  }

  flashEnergyEmpty() {
    if (!this.dom.energyFrame) return;
    this.dom.energyFrame.classList.add('empty-flash');
    window.clearTimeout(this._energyFlashTimer);
    this._energyFlashTimer = window.setTimeout(() => {
      this.dom.energyFrame.classList.remove('empty-flash');
    }, 220);
  }

  openBonfireMenu(controls) {
    controls.setEnabled(false);
    this.dom.bonfireMenu?.classList.remove('hidden');
  }

  openBoonMenu(player, audio, onPick, onAllMaxed) {
    const available = BOON_POOL.filter((b) => (player.boons[b.id] || 0) < b.max);
    if (available.length === 0) {
      onAllMaxed();
      return;
    }

    const shuffled = [...available].sort(() => Math.random() - 0.5).slice(0, 3);
    this.dom.bonfireMenu?.classList.add('hidden');
    if (!this.dom.boonList || !this.dom.boonMenu) {
      onPick(null, 0);
      return;
    }

    this.dom.boonList.innerHTML = '';
    for (const boon of shuffled) {
      const curLv = player.boons[boon.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'menu-btn';
      btn.innerHTML = `
        <span class="menu-btn-head">
          <span class="menu-btn-title">${boon.name}</span>
          <span class="menu-btn-lv">Lv. ${curLv + 1} / ${boon.max}</span>
        </span>
        <span class="menu-btn-desc">${boon.desc}</span>
      `;
      btn.addEventListener('click', () => {
        audio.unlock();
        audio.playBonfire();
        onPick(boon, curLv + 1);
      });
      this.dom.boonList.appendChild(btn);
    }

    this.dom.boonMenu.classList.remove('hidden');
  }

  openDiaryMenu(diaryEntries, controls, onFallbackClose) {
    if (!this.dom.diaryMenu || !this.dom.diaryEntries) {
      onFallbackClose();
      return;
    }
    controls.setEnabled(false);
    this.dom.diaryEntries.innerHTML = '';
    for (const entry of diaryEntries) {
      const wrap = document.createElement('div');
      wrap.className = 'diary-entry';
      const title = document.createElement('div');
      title.className = 'diary-entry-title';
      title.textContent = entry.title;
      const ul = document.createElement('ul');
      ul.className = 'diary-entry-list';
      for (const line of entry.bullets) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      }
      wrap.append(title, ul);
      this.dom.diaryEntries.appendChild(wrap);
    }
    this.dom.diaryMenu.classList.remove('hidden', 'dismissing');
  }

  closeDiaryMenu(onAfterClose) {
    if (!this.dom.diaryMenu) {
      onAfterClose();
      return;
    }
    this.dom.btnDiary?.classList.remove('hidden');
    this.dom.diaryMenu.classList.add('dismissing');
    window.setTimeout(() => {
      this.dom.diaryMenu.classList.add('hidden');
      this.dom.diaryMenu.classList.remove('dismissing');
      onAfterClose();
    }, 420);
  }

  isBlockingModalOpen(dialogueActive) {
    return (
      dialogueActive ||
      (this.dom.bonfireMenu && !this.dom.bonfireMenu.classList.contains('hidden')) ||
      (this.dom.boonMenu && !this.dom.boonMenu.classList.contains('hidden')) ||
      (this.dom.diaryMenu && !this.dom.diaryMenu.classList.contains('hidden')) ||
      (this.dom.deathScreen && !this.dom.deathScreen.classList.contains('hidden'))
    );
  }

  openStatusMenu(player, controls) {
    if (!this.dom.statusMenu || !this.dom.statusBody) return false;
    this._statusPrevControlsEnabled = controls.enabled;
    controls.setEnabled(false);

    const body = this.dom.statusBody;
    body.innerHTML = '';

    // 1. Core combat stats
    const statsGrid = document.createElement('div');
    statsGrid.className = 'status-stats-grid';
    const statItems = [
      { label: 'ATK', value: `${player.getAttackDamage()}` },
      { label: 'DEF', value: `${player.getDefense()}` },
      { label: 'Speed', value: `${player.getMoveSpeed().toFixed(1)}` },
      { label: 'ATK Speed', value: `${player.getAttackSpeedMultiplier().toFixed(2)}x` },
    ];
    for (const s of statItems) {
      const box = document.createElement('div');
      box.className = 'status-stat-box';
      const lbl = document.createElement('span');
      lbl.className = 'status-stat-label';
      lbl.textContent = s.label;
      const val = document.createElement('span');
      val.className = 'status-stat-val';
      val.textContent = s.value;
      box.append(lbl, val);
      statsGrid.appendChild(box);
    }
    body.appendChild(statsGrid);

    // 2. Current equipment (Sword & Armor)
    const eqTitle = document.createElement('div');
    eqTitle.className = 'status-section-title';
    eqTitle.textContent = 'Equipment';
    body.appendChild(eqTitle);

    const eqList = document.createElement('div');
    eqList.className = 'status-equip-list';
    const slots = [
      {
        slotLabel: 'Sword',
        statLabel: 'ATK',
        item: player.equipment.sword,
        statVal: player.equipment.sword?.atk ?? 0,
      },
      {
        slotLabel: 'Armor',
        statLabel: 'DEF',
        item: player.equipment.armor,
        statVal: player.equipment.armor?.def ?? 0,
      },
    ];
    for (const entry of slots) {
      const item = entry.item;
      const rarity = getRarityInfo(item?.rank || 2);
      const card = document.createElement('div');
      card.className = 'chest-item-card';

      const head = document.createElement('div');
      head.className = 'chest-item-kicker';
      const left = document.createElement('span');
      left.textContent = entry.slotLabel;
      const right = document.createElement('span');
      right.className = `rarity-${rarity.rank}`;
      right.textContent = `${rarity.label} · ${entry.statLabel} ${entry.statVal}`;
      head.append(left, right);

      const name = document.createElement('div');
      name.className = `chest-item-name rarity-${rarity.rank}`;
      name.textContent = item?.name || entry.slotLabel;

      card.append(head, name);

      const skill = getEquipmentSkill(item?.skill);
      if (skill) {
        const skillEl = document.createElement('div');
        skillEl.className = 'chest-item-skill';
        const strong = document.createElement('strong');
        strong.textContent = `✦ ${skill.name}`;
        skillEl.append(strong, document.createTextNode(` — ${skill.desc}`));
        card.appendChild(skillEl);
      }

      eqList.appendChild(card);
    }
    body.appendChild(eqList);

    // 3. Learned skills (Bonfire Boons)
    const skillsTitle = document.createElement('div');
    skillsTitle.className = 'status-section-title';
    skillsTitle.textContent = 'Learned Skills';
    body.appendChild(skillsTitle);

    const learned = BOON_POOL.filter((b) => (player.boons[b.id] || 0) > 0);
    if (learned.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'status-empty';
      empty.textContent = 'No skills learned yet';
      body.appendChild(empty);
    } else {
      const skillsList = document.createElement('div');
      skillsList.className = 'status-skills-list';
      for (const boon of learned) {
        const lv = player.boons[boon.id];
        const row = document.createElement('div');
        row.className = 'status-skill-row';

        const head = document.createElement('div');
        head.className = 'status-skill-head';
        const title = document.createElement('span');
        title.className = 'status-skill-name';
        title.textContent = boon.name;
        const lvEl = document.createElement('span');
        lvEl.className = 'status-skill-lv';
        lvEl.textContent = `Lv. ${lv} / ${boon.max}`;
        head.append(title, lvEl);

        const desc = document.createElement('div');
        desc.className = 'status-skill-desc';
        desc.textContent = boon.desc;

        row.append(head, desc);
        skillsList.appendChild(row);
      }
      body.appendChild(skillsList);
    }

    this.dom.statusMenu.classList.remove('hidden');
    return true;
  }

  closeStatusMenu(controls) {
    this.dom.statusMenu?.classList.add('hidden');
    controls.setEnabled(
      this._statusPrevControlsEnabled !== undefined ? this._statusPrevControlsEnabled : true
    );
  }

  openChestLootModal(loot, player, controls) {
    if (!this.dom.chestMenu || !this.dom.chestCompare) return false;
    controls.setEnabled(false);

    const isSword = loot.type === 'sword';
    const current = isSword ? player.equipment.sword : player.equipment.armor;
    const typeLabel = isSword ? 'Weapon' : 'Armor';
    const statLabel = isSword ? 'ATK' : 'DEF';
    const foundVal = isSword ? loot.atk : loot.def;
    const currVal = isSword ? current.atk : current.def;
    const diff = foundVal - currVal;

    const foundRarity = getRarityInfo(loot.rank);
    const currRarity = getRarityInfo(current.rank);

    if (this.dom.chestTitle) {
      this.dom.chestTitle.replaceChildren(
        createEquipmentIcon(isSword, 'chest-slot-icon'),
        document.createTextNode(`Wooden Chest · ${typeLabel}`)
      );
    }

    const buildCard = ({ kicker, item, rarity, value, isFound, delta }) => {
      const card = document.createElement('div');
      card.className = `chest-item-card ${isFound ? 'is-found' : 'is-current'}`;

      const head = document.createElement('div');
      head.className = 'chest-item-kicker';
      const left = document.createElement('span');
      left.className = 'chest-item-kicker-left';
      left.append(createEquipmentIcon(isSword, 'chest-card-icon'), document.createTextNode(kicker));
      const right = document.createElement('span');
      right.className = `rarity-${rarity.rank}`;
      right.textContent = rarity.label;
      head.append(left, right);

      const name = document.createElement('div');
      name.className = `chest-item-name rarity-${rarity.rank}`;
      name.textContent = item.name;

      const statRow = document.createElement('div');
      statRow.className = 'chest-item-stat-row';
      const stat = document.createElement('span');
      stat.className = 'chest-item-stat';
      stat.textContent = `${statLabel} ${value}`;
      statRow.appendChild(stat);

      if (typeof delta === 'number') {
        const badge = document.createElement('span');
        const cls = delta > 0 ? 'better' : delta < 0 ? 'worse' : 'same';
        badge.className = `chest-stat-delta ${cls}`;
        badge.textContent = delta > 0 ? `+${delta} ▲` : delta < 0 ? `${delta} ▼` : '±0';
        statRow.appendChild(badge);
      }

      card.append(head, name, statRow);

      const skill = getEquipmentSkill(item.skill);
      if (skill) {
        const skillEl = document.createElement('div');
        skillEl.className = 'chest-item-skill';
        const strong = document.createElement('strong');
        strong.textContent = `✦ ${skill.name}`;
        skillEl.append(strong, document.createTextNode(` — ${skill.desc}`));
        card.appendChild(skillEl);
      }

      return card;
    };

    this.dom.chestCompare.innerHTML = '';
    this.dom.chestCompare.append(
      buildCard({
        kicker: 'Current',
        item: current,
        rarity: currRarity,
        value: currVal,
        isFound: false,
      }),
      buildCard({
        kicker: 'New',
        item: loot,
        rarity: foundRarity,
        value: foundVal,
        isFound: true,
        delta: diff,
      })
    );

    this.dom.chestMenu.classList.remove('hidden');
    return true;
  }

  hideChestMenu() {
    this.dom.chestMenu?.classList.add('hidden');
  }

  hideAllOverlays() {
    this.dom.bonfireMenu?.classList.add('hidden');
    this.dom.boonMenu?.classList.add('hidden');
    this.dom.diaryMenu?.classList.add('hidden');
    this.dom.statusMenu?.classList.add('hidden');
    this.dom.chestMenu?.classList.add('hidden');
  }
}
