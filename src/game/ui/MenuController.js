import { getEquipmentSkill, getRarityInfo } from '../config.js';
import { BOON_POOL } from '../data/boons.js';

const SKYRIM_ICON_PATHS = {
  // Skyrim-style angled broadsword
  weapon: [
    { d: 'M19.5 3.5L15 5 8.5 11.5 6.8 9.8 5.4 11.2 7.5 13.3 4 16.8 3.2 20.8 7.2 20 10.7 16.5 12.8 18.6 14.2 17.2 12.5 15.5 19 9 20.5 4.5z', fill: true },
    { d: 'M10.5 13.5L17.5 6.5', stroke: true, width: '1.2', color: '#14100e' },
  ],
  // Skyrim-style Nordic cuirass / chestplate
  armor: [
    { d: 'M7 3.5L10 5h4l3-1.5 4 2.8-1.8 4.2-2.2-.8V20l-5 1.5L7 20V9.7l-2.2.8L3 6.3 7 3.5z', fill: true },
    { d: 'M9 6.5L12 9l3-2.5M12 9v10.5', stroke: true, width: '1.3', color: '#14100e' },
  ],
  // ATK: Sharp upward greatsword / strike point
  atk: [
    { d: 'M12 2L14.6 6.2 13.6 14.5h2.9v2.2h-3.2V21h-2.6v-4.3H7.5v-2.2h2.9L9.4 6.2 12 2z', fill: true },
  ],
  // DEF: Nordic kite shield
  def: [
    { d: 'M12 2.5L4.5 5.2v6.1c0 4.9 3.2 8.9 7.5 10.2 4.3-1.3 7.5-5.3 7.5-10.2V5.2L12 2.5z', fill: true },
    { d: 'M12 5.2v13.5M7.5 8.5h9', stroke: true, width: '1.3', color: '#14100e' },
  ],
  // SPEED: Winged boot silhouette
  speed: [
    { d: 'M10 4h4.2l-.8 7.5 4.8 1.7c1.1.4 1.8 1.4 1.8 2.5V19H4v-3.2l4.4-1.3L10 4z', fill: true },
    { d: 'M3.5 7.5h4.2M2.5 10.5h4.6', stroke: true, width: '1.6' },
  ],
  // ATK SPEED: Twin swift slash blades
  atkSpeed: [
    { d: 'M19.5 3.5L12.5 10.5l1.6 1.6 6.9-7-1.5-1.6zM12 11l-7.5 7.5 1.5 1.5 7.5-7.5L12 11z', fill: true },
    { d: 'M4.5 6.5c3.5-2.2 7.8-2.4 11.2-.5M8.5 18.5c3.5 1.8 7.6 1.3 10.8-1.3', stroke: true, width: '1.5' },
  ],
  // Boon: Swift Blade (slender fast blade + speed streaks)
  boon_atkSpeed: [
    { d: 'M20 4l-4.5 1.2-7.8 7.8 2.8 2.8 7.8-7.8L20 4zM7.2 14.5l-3.7 3.7 2.3 2.3 3.7-3.7-2.3-2.3z', fill: true },
    { d: 'M4 8.5h4.5M3 12h3.5M12 20h4.5', stroke: true, width: '1.5' },
  ],
  // Boon: Heavy Blow (warhammer + impact shockwave)
  boon_knockback: [
    { d: 'M6 4h9v5H6V4zm3.5 5h2v11.5h-2V9z', fill: true },
    { d: 'M17.5 4.5c1.8 1.5 1.8 4 0 5.5M20 3c2.4 2.2 2.4 6.3 0 8.5', stroke: true, width: '1.5' },
  ],
  // Boon: Swift Riposte (shield + counter thrust)
  boon_counter: [
    { d: 'M9 4.5L3.5 6.8v4.5c0 3.7 2.3 6.8 5.5 7.9 3.2-1.1 5.5-4.2 5.5-7.9V6.8L9 4.5z', fill: true },
    { d: 'M20.5 4.5l-7.2 7.2 1.8 1.8 5.4-9z', fill: true },
    { d: 'M12.5 14l3.5 3.5', stroke: true, width: '1.8' },
  ],
  // Boon: Twin Cleave (crossed twin blades)
  boon_doubleSwing: [
    { d: 'M4.5 4l3.5 1.2 11.5 11.5-2 2L6 7.2 4.5 4zm15 0L16 5.2 4.5 16.7l2 2L18 7.2 19.5 4z', fill: true },
    { d: 'M6 19.5l2.5-2.5M18 19.5l-2.5-2.5', stroke: true, width: '1.8' },
  ],
  // Boon: Phantom Dash (forward lunging spectral blade + dash trails)
  boon_dashAttack: [
    { d: 'M21 12l-7.5-5.5v3.2H7.5v4.6h6v3.2L21 12z', fill: true },
    { d: 'M3 8.5h4.5M2 12h3.5M3 15.5h4.5', stroke: true, width: '1.6' },
  ],
};

export function createSkyrimIcon(kind, className = 'skyrim-icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('skyrim-icon', className);

  const specs = SKYRIM_ICON_PATHS[kind] || SKYRIM_ICON_PATHS.weapon;
  for (const spec of specs) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', spec.d);
    if (spec.fill) {
      p.setAttribute('fill', 'currentColor');
    } else {
      p.setAttribute('fill', 'none');
    }
    if (spec.stroke) {
      p.setAttribute('stroke', spec.color || 'currentColor');
      p.setAttribute('stroke-width', spec.width || '1.5');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
    }
    svg.appendChild(p);
  }
  return svg;
}

export function createEquipmentIcon(isSword, className = 'chest-slot-icon') {
  return createSkyrimIcon(isSword ? 'weapon' : 'armor', className);
}

export class MenuController {
  constructor(dom) {
    this.dom = dom;
    this.toastTimer = 0;
    this._energyFlashTimer = null;
    this._statusPrevControlsEnabled = true;
    if (this.dom.diaryMenu) {
      this.dom.diaryMenu.style.backgroundImage = `url('${import.meta.env.BASE_URL}textures/old_paper.jpg')`;
    }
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

    const vig = this.dom.lowHpVignette;
    if (vig) {
      const hpRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
      const intensity =
        player.hp > 0 && hpRatio <= 0.4 ? Math.max(0, Math.min(1, (0.4 - hpRatio) / 0.3)) : 0;
      vig.style.setProperty('--low-hp-intensity', intensity.toFixed(3));
      vig.classList.toggle('active', intensity > 0);
      vig.classList.toggle('critical', player.hp > 0 && hpRatio <= 0.22);
    }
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

  openBoonMenu(player, audio, onPick, onAllMaxed, fireCount = 1) {
    const available = BOON_POOL.filter(
      (b) => (player.boons[b.id] || 0) < b.max && (!b.minFire || fireCount >= b.minFire)
    );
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
      btn.className = 'ui-btn ui-btn--choice boon-btn';

      const iconBox = document.createElement('span');
      iconBox.className = 'boon-icon-cell';
      iconBox.appendChild(createSkyrimIcon(`boon_${boon.id}`, 'boon-icon'));

      const body = document.createElement('span');
      body.className = 'boon-btn-body';

      const head = document.createElement('span');
      head.className = 'ui-btn-head';
      const title = document.createElement('span');
      title.className = 'ui-btn-title';
      title.textContent = boon.name;
      const lv = document.createElement('span');
      lv.className = 'ui-btn-lv';
      lv.textContent = `Lv. ${curLv + 1} / ${boon.max}`;
      head.append(title, lv);

      const desc = document.createElement('span');
      desc.className = 'ui-btn-desc';
      desc.textContent = boon.desc;

      body.append(head, desc);
      btn.append(iconBox, body);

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
      (this.dom.deathScreen && !this.dom.deathScreen.classList.contains('hidden')) ||
      (this.dom.betaEndMenu && !this.dom.betaEndMenu.classList.contains('hidden'))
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
      { icon: 'atk', label: 'ATK', value: `${player.getAttackDamage()}` },
      { icon: 'def', label: 'DEF', value: `${player.getDefense()}` },
      { icon: 'speed', label: 'Speed', value: `${player.getMoveSpeed().toFixed(1)}` },
      { icon: 'atkSpeed', label: 'ATK Speed', value: `${player.getAttackSpeedMultiplier().toFixed(2)}x` },
    ];
    for (const s of statItems) {
      const box = document.createElement('div');
      box.className = 'status-stat-box';
      const left = document.createElement('span');
      left.className = 'status-stat-left';
      const lbl = document.createElement('span');
      lbl.className = 'status-stat-label';
      lbl.textContent = s.label;
      left.append(createSkyrimIcon(s.icon, 'status-stat-icon'), lbl);
      const val = document.createElement('span');
      val.className = 'status-stat-val';
      val.textContent = s.value;
      box.append(left, val);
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
        isSword: true,
        slotLabel: 'Weapon',
        statLabel: 'ATK',
        item: player.equipment.sword,
        statVal: player.equipment.sword?.atk ?? 0,
      },
      {
        isSword: false,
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
      card.className = 'status-equip-card';

      const iconCell = document.createElement('div');
      iconCell.className = 'status-equip-icon-cell';
      iconCell.appendChild(createEquipmentIcon(entry.isSword, 'status-equip-icon'));

      const info = document.createElement('div');
      info.className = 'status-equip-info';

      const topRow = document.createElement('div');
      topRow.className = 'status-equip-top';
      const rankEl = document.createElement('span');
      rankEl.className = 'status-equip-rank';
      rankEl.textContent = rarity.label;
      const statLbl = document.createElement('span');
      statLbl.className = 'status-equip-stat-label';
      statLbl.textContent = entry.statLabel;
      topRow.append(rankEl, statLbl);

      const bottomRow = document.createElement('div');
      bottomRow.className = 'status-equip-bottom';
      const name = document.createElement('div');
      name.className = `status-equip-name rarity-${rarity.rank}`;
      name.textContent = item?.name || entry.slotLabel;
      const statVal = document.createElement('span');
      statVal.className = 'status-equip-stat-val';
      statVal.textContent = `${entry.statVal}`;
      bottomRow.append(name, statVal);

      info.append(topRow, bottomRow);

      const skill = getEquipmentSkill(item?.skill);
      if (skill) {
        const skillEl = document.createElement('div');
        skillEl.className = 'chest-item-skill';
        const strong = document.createElement('strong');
        strong.textContent = skill.name;
        skillEl.append(strong, document.createTextNode(skill.desc));
        info.appendChild(skillEl);
      }

      card.append(iconCell, info);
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

        const iconCell = document.createElement('div');
        iconCell.className = 'status-skill-icon-cell';
        iconCell.appendChild(createSkyrimIcon(`boon_${boon.id}`, 'status-skill-icon'));

        const info = document.createElement('div');
        info.className = 'status-skill-info';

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

        info.append(head, desc);
        row.append(iconCell, info);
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
      this.dom.chestTitle.textContent = isSword
        ? "You've found a sword"
        : "You've found armor";
    }

    const buildCard = ({ kicker, item, rarity, value, isFound, delta }) => {
      const card = document.createElement('div');
      card.className = `chest-item-card ${isFound ? 'is-found' : 'is-current'}`;

      const head = document.createElement('div');
      head.className = 'chest-item-kicker';
      const left = document.createElement('span');
      left.className = `rarity-${rarity.rank}`;
      left.textContent = rarity.label;
      const right = document.createElement('span');
      right.textContent = kicker;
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
        strong.textContent = skill.name;
        skillEl.append(strong, document.createTextNode(skill.desc));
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
    this.dom.betaEndMenu?.classList.add('hidden');
  }
}
