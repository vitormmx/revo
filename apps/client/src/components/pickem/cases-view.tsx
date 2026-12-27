import { Sparkles, Trash2 } from 'lucide-react';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import casesData from './cs2-cases.json';

type TCaseSkin = {
  id: string;
  name: string;
  rarity: string;
  color: string;
  image: string;
};

type TCaseDef = {
  id: string;
  name: string;
  image: string;
  items: TCaseSkin[];
  rare: TCaseSkin[];
};

type TInventoryItem = TCaseSkin & {
  uid: string;
  wear: string;
  floatVal: string;
  statTrak: boolean;
  price: number;
  caseName: string;
  openedAt: number;
};

const CASES = casesData as TCaseDef[];
const INV_KEY = 'revo_cs2_cases_inv_v1';
const CARD_WIDTH = 132;
const CARD_GAP = 8;
const WIN_INDEX = 45;
const STRIP_LEN = 56;

const WEARS = [
  { name: 'Factory New', min: 0.0, max: 0.07, mult: 1.8 },
  { name: 'Minimal Wear', min: 0.07, max: 0.15, mult: 1.3 },
  { name: 'Field-Tested', min: 0.15, max: 0.38, mult: 1.0 },
  { name: 'Well-Worn', min: 0.38, max: 0.45, mult: 0.8 },
  { name: 'Battle-Scarred', min: 0.45, max: 0.99, mult: 0.65 }
];

function rollItem(c: TCaseDef): TCaseSkin {
  const r = Math.random() * 100;
  let pool: TCaseSkin[] = [];
  if (r < 0.26 && c.rare.length > 0) {
    pool = c.rare;
  } else if (r < 0.9) {
    pool = c.items.filter((i) => i.rarity === 'Covert');
  } else if (r < 4.1) {
    pool = c.items.filter((i) => i.rarity === 'Classified');
  } else if (r < 20.08) {
    pool = c.items.filter((i) => i.rarity === 'Restricted');
  } else {
    pool = c.items.filter((i) => i.rarity === 'Mil-Spec Grade');
  }
  if (pool.length === 0) pool = c.items;
  return pool[Math.floor(Math.random() * pool.length)];
}

function estimatePrice(rarity: string, wearMult: number, statTrak: boolean): number {
  const base =
    rarity === 'Exceedingly Rare'
      ? 420
      : rarity === 'Covert'
        ? 85
        : rarity === 'Classified'
          ? 22
          : rarity === 'Restricted'
            ? 4.5
            : 0.45;
  return Number((base * wearMult * (statTrak ? 2.1 : 1)).toFixed(2));
}

function playTick(freq = 640) {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.045);
    setTimeout(() => void ctx.close(), 100);
  } catch {
    // ignore audio block
  }
}

const CasesView = memo(() => {
  const [selectedCase, setSelectedCase] = useState<TCaseDef>(CASES[0]);
  const [strip, setStrip] = useState<TCaseSkin[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [offsetX, setOffsetX] = useState(0);
  const [winner, setWinner] = useState<TInventoryItem | null>(null);
  const [inventory, setInventory] = useState<TInventoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(INV_KEY);
      return raw ? (JSON.parse(raw) as TInventoryItem[]) : [];
    } catch {
      return [];
    }
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(INV_KEY, JSON.stringify(inventory.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [inventory]);

  const handleOpenCase = useCallback(() => {
    if (spinning) return;
    setWinner(null);

    const nextStrip: TCaseSkin[] = [];
    for (let i = 0; i < STRIP_LEN; i++) {
      nextStrip.push(rollItem(selectedCase));
    }
    const wonSkin = nextStrip[WIN_INDEX];
    const wearObj = WEARS[Math.floor(Math.random() * WEARS.length)];
    const floatVal = (
      wearObj.min +
      Math.random() * (wearObj.max - wearObj.min)
    ).toFixed(4);
    const statTrak = Math.random() < 0.1;
    const wonItem: TInventoryItem = {
      ...wonSkin,
      uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      wear: wearObj.name,
      floatVal,
      statTrak,
      price: estimatePrice(wonSkin.rarity, wearObj.mult, statTrak),
      caseName: selectedCase.name,
      openedAt: Date.now()
    };

    setStrip(nextStrip);
    setOffsetX(0);
    setSpinning(true);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const containerWidth = containerRef.current?.clientWidth || 760;
        const step = CARD_WIDTH + CARD_GAP;
        const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.55);
        const target =
          WIN_INDEX * step + CARD_WIDTH / 2 - containerWidth / 2 + jitter;
        setOffsetX(target);
      });
    });

    playTick(520);
    setTimeout(() => {
      setSpinning(false);
      setWinner(wonItem);
      setInventory((prev) => [wonItem, ...prev]);
      playTick(wonItem.rarity === 'Exceedingly Rare' ? 1100 : 880);
    }, 4600);
  }, [selectedCase, spinning]);

  const totalValue = inventory.reduce((acc, it) => acc + it.price, 0);

  return (
    <div className="flex-1 overflow-auto p-4 space-y-5">
      {/* Case Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {CASES.map((c) => {
          const active = c.id === selectedCase.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={spinning}
              onClick={() => {
                setSelectedCase(c);
                setWinner(null);
              }}
              className={`rounded-xl border p-2.5 flex flex-col items-center gap-1.5 transition-all ${
                active
                  ? 'border-amber-400 bg-amber-500/20 shadow-lg scale-[1.02]'
                  : 'border-[#6b3617]/70 bg-[#240f06]/80 hover:border-amber-400/50'
              }`}
            >
              <img
                src={c.image}
                alt={c.name}
                className="h-16 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.7)]"
              />
              <span className="text-[11px] font-bold text-center text-amber-100 leading-tight line-clamp-2">
                {c.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Roulette Stage */}
      <div className="rounded-xl border border-[#7c411d] bg-[#160903]/90 p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src={selectedCase.image}
              alt={selectedCase.name}
              className="h-9 object-contain"
            />
            <div>
              <div className="text-sm font-extrabold text-white">
                {selectedCase.name}
              </div>
              <div className="text-[11px] text-amber-200/70">
                {selectedCase.items.length} skins + {selectedCase.rare.length}{' '}
                itens raros ★ (PNGs oficiais CS2)
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={spinning}
            onClick={handleOpenCase}
            className="px-5 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg"
          >
            <Sparkles className="size-4" />
            {spinning ? 'Girando...' : 'Abrir Caixa'}
          </button>
        </div>

        {/* Spinner Track */}
        <div
          ref={containerRef}
          className="relative w-full h-36 rounded-lg border border-amber-500/30 bg-black/70 overflow-hidden flex items-center"
        >
          {/* Center Needle */}
          <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-amber-400 z-20 shadow-[0_0_12px_#fbbf24]" />

          {strip.length > 0 ? (
            <div
              className="flex items-center gap-2 px-2"
              style={{
                transform: `translateX(-${offsetX}px)`,
                transition: spinning
                  ? 'transform 4.5s cubic-bezier(0.12, 0.85, 0.18, 1)'
                  : 'none'
              }}
            >
              {strip.map((skin, idx) => (
                <div
                  key={`${skin.id}-${idx}`}
                  style={{
                    width: CARD_WIDTH,
                    borderBottomColor: skin.color
                  }}
                  className="shrink-0 h-28 rounded-lg bg-[#1d110a] border border-white/10 border-b-4 p-2 flex flex-col items-center justify-between"
                >
                  <img
                    src={skin.image}
                    alt={skin.name}
                    className="h-16 object-contain drop-shadow"
                  />
                  <span className="text-[9px] font-bold text-amber-50 truncate w-full text-center">
                    {skin.name}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="w-full text-center text-xs text-amber-200/50">
              Clique em <strong>Abrir Caixa</strong> para girar a roleta!
            </div>
          )}
        </div>

        {/* Winner Banner */}
        {winner && (
          <div
            style={{ borderColor: winner.color }}
            className="rounded-xl border-2 bg-gradient-to-r from-black/80 via-[#2a1308] to-black/80 p-3.5 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4">
              <img
                src={winner.image}
                alt={winner.name}
                className="h-20 object-contain drop-shadow-[0_0_16px_rgba(255,215,0,0.4)]"
              />
              <div>
                <div
                  style={{ color: winner.color }}
                  className="text-[11px] font-black uppercase tracking-widest"
                >
                  {winner.rarity} {winner.statTrak ? '· StatTrak™' : ''}
                </div>
                <div className="text-base font-extrabold text-white">
                  {winner.name}
                </div>
                <div className="text-xs text-amber-200/75">
                  {winner.wear} · Float {winner.floatVal}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase text-amber-200/60">
                Valor Estimado
              </div>
              <div className="text-xl font-black font-mono text-emerald-400">
                ${winner.price.toFixed(2)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inventory */}
      <div className="rounded-xl border border-[#6b3617]/80 bg-[#1e0c04]/85 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
            Seu Inventário ({inventory.length} itens · Total:{' '}
            <span className="text-emerald-400 font-mono">
              ${totalValue.toFixed(2)}
            </span>
            )
          </div>
          {inventory.length > 0 && (
            <button
              type="button"
              onClick={() => setInventory([])}
              className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1"
            >
              <Trash2 className="size-3" />
              Limpar
            </button>
          )}
        </div>

        {inventory.length === 0 ? (
          <div className="py-6 text-center text-xs text-amber-200/45">
            Abra sua primeira caixa para começar seu inventário!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
            {inventory.map((it) => (
              <div
                key={it.uid}
                style={{ borderBottomColor: it.color }}
                className="rounded-lg border border-white/10 border-b-2 bg-black/50 p-2 flex flex-col items-center gap-1 text-center"
              >
                <img
                  src={it.image}
                  alt={it.name}
                  className="h-14 object-contain"
                />
                <div className="text-[10px] font-bold text-white truncate w-full">
                  {it.statTrak ? 'ST™ ' : ''}
                  {it.name}
                </div>
                <div className="text-[9px] text-amber-200/60">{it.wear}</div>
                <div className="text-[10px] font-mono font-bold text-emerald-400">
                  ${it.price.toFixed(2)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export { CasesView };
