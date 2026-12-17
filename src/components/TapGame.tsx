import React, { useCallback, useRef, useState } from 'react';
import { RARITIES, RARITY_LIST, type Rarity } from '../config/rarities';
import { generateByTier, pickRarity } from '../lib/tapGenerator';
import { loadTapState, saveTapState, clearTapState, type TapState } from '../lib/tapStorage';
import { hapticImpact, hapticNotify } from '../lib/telegram';
import { sound } from '../lib/sound';
import { PlateCard } from './PlateCard';

export function TapGame() {
  const [state, setState] = useState<TapState>(() => loadTapState());
  const [current, setCurrent] = useState<{ plate: string; rarity: Rarity; key: number } | null>(null);
  const [combo, setCombo] = useState(0);
  const [shake, setShake] = useState(false);
  const lastTapRef = useRef(0);
  const plateKey = useRef(0);

  const handleTap = useCallback(() => {
    const rarity = pickRarity(true);
    const plate = generateByTier(rarity, true);
    plateKey.current += 1;
    setCurrent({ plate, rarity, key: plateKey.current });

    const now = Date.now();
    const nextCombo = now - lastTapRef.current < 700 ? combo + 1 : 1;
    setCombo(nextCombo);
    lastTapRef.current = now;

    const tier = RARITIES[rarity].tier;
    const nextState: TapState = {
      ...state,
      totalTaps: state.totalTaps + 1,
      bestRarity: tier > RARITIES[state.bestRarity].tier ? rarity : state.bestRarity,
      stats: { ...state.stats, [rarity]: state.stats[rarity] + 1 },
      recent: [{ plate, rarity, ts: now }, ...state.recent].slice(0, 60),
    };
    setState(nextState);
    saveTapState(nextState);

    if (state.soundEnabled) {
      sound.tap(tier);
      if (tier >= 2) sound.fanfare(tier);
    }

    if (tier >= 4) {
      hapticImpact('heavy');
      hapticNotify('success');
      setShake(true);
      setTimeout(() => setShake(false), 500);
    } else if (tier >= 2) {
      hapticImpact('medium');
      hapticNotify('success');
    } else {
      hapticImpact('light');
    }
  }, [state, combo]);

  const handleClear = () => {
    const next = clearTapState();
    setState(next);
    setCurrent(null);
    setCombo(0);
  };

  const toggleSound = () => {
    const next = { ...state, soundEnabled: !state.soundEnabled };
    setState(next);
    saveTapState(next);
  };

  return (
    <div className={`tap-game${shake ? ' shake' : ''}`}>
      {/* Stage — последний номер */}
      <div className="tap-stage">
        {current ? (
          <>
            <div className="plate-anim-wrapper" key={current.key}>
              <PlateCard plate={current.plate} rarity={current.rarity} size="large" animated />
            </div>
            <div className={`rarity-label rarity-${current.rarity}`}>
              {RARITIES[current.rarity].emoji} {RARITIES[current.rarity].name}
            </div>
          </>
        ) : (
          <div className="tap-placeholder">
            <div className="placeholder-icon">🚗</div>
            <div>Нажми ТАП — вытяни свой первый номер</div>
          </div>
        )}
        {combo >= 3 && current && (
          <div className="combo-badge">🔥 x{combo}</div>
        )}
      </div>

      {/* Tap button */}
      <button
        className="tap-button"
        onClick={handleTap}
        aria-label="Сгенерировать номер"
      >
        <span className="tap-button-inner">
          <span className="tap-icon">🚗</span>
          <span className="tap-text">ТАП</span>
        </span>
      </button>

      {/* Summary */}
      <div className="tap-summary">
        <div className="summary-cell">
          <div className="summary-value">{state.totalTaps}</div>
          <div className="summary-label">тапов</div>
        </div>
        <div className="summary-cell">
          <div className="summary-value">
            {RARITIES[state.bestRarity].emoji}
          </div>
          <div className="summary-label">{RARITIES[state.bestRarity].name}</div>
        </div>
        <button className="summary-cell sound-toggle" onClick={toggleSound}>
          <div className="summary-value">{state.soundEnabled ? '🔊' : '🔇'}</div>
          <div className="summary-label">звук</div>
        </button>
      </div>

      {/* Rarity stats */}
      <div className="rarity-stats">
        {RARITY_LIST.map((r) => (
          <div key={r.id} className={`rarity-stat rarity-${r.id}`}>
            <span className="rs-emoji">{r.emoji}</span>
            <span className="rs-count">{state.stats[r.id]}</span>
          </div>
        ))}
      </div>

      {/* Collection */}
      {state.recent.length > 0 && (
        <div className="collection">
          <div className="collection-header">
            <span className="section-title" style={{ margin: 0 }}>
              Коллекция
            </span>
            <button className="btn danger" onClick={handleClear} type="button">
              Сбросить
            </button>
          </div>
          <div className="collection-grid">
            {state.recent.map((item, i) => (
              <PlateCard
                key={`${item.ts}-${i}`}
                plate={item.plate}
                rarity={item.rarity}
                size="small"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}