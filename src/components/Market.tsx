
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const MARKET_URL =
  'https://gudimsstrxjfoawmggab.supabase.co/functions/v1/market';

type Listing = {
  id: string;
  item_type: 'plate' | 'car';
  item_name: string;
  rarity: string;
  price: number;
  seller_name: string;
  is_mine: boolean;
};

type MarketProps = {
  initData: string;
  onRefresh: () => void | Promise<void>;
};

const rarityNames: Record<string, string> = {
  common: 'Обычный',
  uncommon: 'Необычный',
  rare: 'Редкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
  mythic: 'Мифический',
  exclusive: 'Эксклюзивный',
};

const money = (value: number) =>
  Number(value).toLocaleString('ru-RU');

export async function marketApi(
  initData: string,
  action: string,
  payload: Record<string, unknown> = {}
) {
  const response = await fetch(MARKET_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...payload,
      initData,
      action,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error || 'Ошибка рынка');
  }

  return result.data;
}

export function Market({
  initData,
  onRefresh,
}: MarketProps) {
  const [itemType, setItemType] =
    useState<'plate' | 'car'>('plate');

  const [mine, setMine] = useState(false);
  const [search, setSearch] = useState('');
  const [rarity, setRarity] = useState('');
  const [sort, setSort] = useState('newest');
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [selected, setSelected] =
    useState<Listing | null>(null);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');
    setItems([]);

    const timer = setTimeout(async () => {
      try {
        if (!initData) {
          throw new Error('Открой игру через Telegram');
        }

        const data = await marketApi(
          initData,
          'list',
          {
            itemType,
            search,
            rarity: rarity || null,
            sort,
            mine,
            offset: 0,
          }
        );

        if (active) {
          setItems(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : 'Ошибка загрузки рынка'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    initData,
    itemType,
    search,
    rarity,
    sort,
    mine,
    reload,
  ]);

  async function confirmAction() {
    if (!selected || busy) return;

    setBusy(true);
    setError('');
    setNotice('');

    try {
      await marketApi(
        initData,
        selected.is_mine ? 'cancel' : 'buy',
        { listingId: selected.id }
      );

      setNotice(
        selected.is_mine
          ? 'Объявление снято с продажи'
          : 'Покупка успешно завершена'
      );

      setSelected(null);
      setReload(value => value + 1);

      try {
        await onRefresh();
      } catch {
        setNotice(
          'Операция выполнена. Перезайди в игру для обновления гаража и баланса.'
        );
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Не удалось выполнить операцию'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="market-page">
      <div className="market-header">
        <small>N0MER0K MARKET</small>
        <h2>Рынок</h2>
        <p>
          Покупай и продавай номера и автомобили
          другим игрокам.
        </p>
        <span>Комиссия с продажи — 5%</span>
      </div>

      <div className="market-tabs">
        <button
          className={itemType === 'plate' ? 'active' : ''}
          onClick={() => setItemType('plate')}
        >
          Номера
        </button>

        <button
          className={itemType === 'car' ? 'active' : ''}
          onClick={() => setItemType('car')}
        >
          Автомобили
        </button>
      </div>

      <div className="market-tabs">
        <button
          className={!mine ? 'active' : ''}
          onClick={() => setMine(false)}
        >
          Все объявления
        </button>

        <button
          className={mine ? 'active' : ''}
          onClick={() => setMine(true)}
        >
          Мои объявления
        </button>
      </div>

      <div className="market-filters">
        <input
          value={search}
          placeholder="Поиск..."
          onChange={e => setSearch(e.target.value)}
        />

        <select
          value={rarity}
          onChange={e => setRarity(e.target.value)}
        >
          <option value="">Все редкости</option>

          {Object.entries(rarityNames).map(
            ([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            )
          )}
        </select>

        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
        >
          <option value="newest">Сначала новые</option>
          <option value="price_asc">Сначала дешёвые</option>
          <option value="price_desc">Сначала дорогие</option>
        </select>

        <button
          onClick={() => setReload(value => value + 1)}
        >
          Обновить
        </button>
      </div>

      {error && (
        <div className="market-error">{error}</div>
      )}

      {notice && (
        <div className="market-notice">{notice}</div>
      )}

      {loading ? (
        <div className="market-empty">
          Загрузка рынка...
        </div>
      ) : !error && items.length === 0 ? (
        <div className="market-empty">
          <h3>Объявлений пока нет</h3>
          <p>Здесь появятся предложения игроков.</p>
        </div>
      ) : (
        <div className="market-grid">
          {items.map(item => (
            <article
              key={item.id}
              className={`market-card ${item.rarity}`}
            >
              <div className="market-rarity">
                {rarityNames[item.rarity] || item.rarity}
              </div>

              {item.item_type === 'plate' ? (
                <div className="market-plate">
                  {item.item_name}
                </div>
              ) : (
                <div className="market-car">
                  <img
                    src={
                      import.meta.env.BASE_URL +
                      'assets/cars/' +
                      encodeURIComponent(item.item_name) +
                      '.png'
                    }
                    alt={item.item_name}
                    onError={e => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  <strong>
                    {item.item_name
                      .replace(/_/g, ' ')
                      .toUpperCase()}
                  </strong>
                </div>
              )}

              <div className="market-seller">
                {item.is_mine
                  ? 'Твоё объявление'
                  : item.seller_name || 'Игрок'}
              </div>

              <div className="market-price">
                {money(item.price)} ₽
              </div>

              <button
                className="market-buy"
                onClick={() => {
                  setError('');
                  setSelected(item);
                }}
              >
                {item.is_mine
                  ? 'Снять с продажи'
                  : 'Купить'}
              </button>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div
          className="market-modal-backdrop"
          onClick={() => {
            if (!busy) setSelected(null);
          }}
        >
          <div
            className="market-modal"
            onClick={e => e.stopPropagation()}
          >
            <h3>
              {selected.is_mine
                ? 'Снять объявление?'
                : 'Подтверждение покупки'}
            </h3>

            <p>{selected.item_name}</p>

            <div className="market-price">
              {money(selected.price)} ₽
            </div>

            <p>
              {selected.is_mine
                ? 'Предмет останется в твоей коллекции.'
                : 'Предмет будет добавлен в твою коллекцию.'}
            </p>

            {error && (
              <div className="market-error">
                {error}
              </div>
            )}

            <button
              className="market-buy"
              disabled={busy}
              onClick={() => void confirmAction()}
            >
              {busy
                ? 'Подождите...'
                : 'Подтвердить'}
            </button>

            <button
              className="market-cancel"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              Отмена
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MarketSellButton({
  initData,
  itemType,
  itemId,
  itemName,
  onListed,
  className,
}: {
  initData: string;
  itemType: 'plate' | 'car';
  itemId: string | number;
  itemName: string;
  onListed?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const [listed, setListed] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const amount = Number(price);
  const valid = Number.isSafeInteger(amount) && amount > 0 && amount <= 1000000000000;
  const commission = valid ? Math.ceil(amount * 0.05) : 0;

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      triggerRef.current?.focus({ preventScroll: true });
    };
  }, [open]);

  async function submit() {
    if (!valid || busy || listed || !initData) return;
    setBusy(true);
    setError('');
    try {
      await marketApi(initData, 'create', {
        itemType,
        itemId: String(itemId),
        price: amount,
      });
      setListed(true);
      setOpen(false);
      onListed?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка выставления на рынок');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={['market-sell-trigger', className].filter(Boolean).join(' ')}
        aria-label={listed ? 'Предмет на рынке' : 'Выставить на рынок'}
        disabled={listed || !initData}
        onClick={() => {
          setPrice('');
          setError('');
          setOpen(true);
        }}
      >
        {listed ? 'На рынке' : 'Выставить'}
      </button>

      {open && createPortal(
        <dialog
          ref={dialogRef}
          className="market-sell-dialog"
          aria-labelledby={titleId}
          onCancel={e => {
            e.preventDefault();
            if (!busy) setOpen(false);
          }}
          onClick={e => {
            if (e.target === e.currentTarget && !busy) setOpen(false);
            e.stopPropagation();
          }}
        >
          <form className="market-sell-body" onSubmit={e => { e.preventDefault(); void submit(); }}>
            <header className="market-sell-header">
              <div>
                <small>РЫНОК ИГРОКОВ</small>
                <h3 id={titleId}>Выставить на рынок</h3>
              </div>
              <button type="button" className="market-sell-close" aria-label="Закрыть" disabled={busy} onClick={() => setOpen(false)}>×</button>
            </header>
            <div className="market-sell-preview">
              {itemType === 'plate' ? <div className="market-plate">{itemName}</div> : <strong>{itemName}</strong>}
              <small>{itemType === 'plate' ? 'Номерной знак' : 'Автомобиль'}</small>
            </div>
            <label className="market-sell-label">
              Цена продажи
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="1000000000000"
                step="1"
                placeholder="Введите сумму в ₽"
                value={price}
                disabled={busy}
                onChange={e => setPrice(e.target.value)}
              />
            </label>
            <div className="market-sell-totals">
              <div><span>Цена</span><b>{money(valid ? amount : 0)} ₽</b></div>
              <div><span>Комиссия 5%</span><b>−{money(commission)} ₽</b></div>
              <div><span>Ты получишь</span><b>{money(valid ? amount - commission : 0)} ₽</b></div>
            </div>
            <p className="market-sell-note">Пока объявление активно, предмет нельзя продать или передать другим способом.</p>
            {error && <div className="market-error" role="alert">{error}</div>}
            <div className="market-sell-actions">
              <button type="button" className="market-cancel" disabled={busy} onClick={() => setOpen(false)}>Отмена</button>
              <button type="submit" className="market-buy" disabled={!valid || busy}>{busy ? 'Выставляем...' : 'Подтвердить'}</button>
            </div>
          </form>
        </dialog>,
        document.body
      )}
    </>
  );
}
