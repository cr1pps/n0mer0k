 
import { useEffect, useState } from 'react';

type ItemType = 'plate' | 'car';

type Listing = {
  id: string;
  item_type: ItemType;
  item_name: string;
  rarity: string;
  price: number;
  seller_name: string;
  is_mine: boolean;
};

type Props = {
  initData: string;
  onRefresh: () => void | Promise<void>;
};

const API = 'https://gudimsstrxjfoawmggab.supabase.co/functions/v1/market';

const rarities: Record<string, string> = {
  common: 'Обычный',
  uncommon: 'Необычный',
  rare: 'Редкий',
  superrare: 'Сверхредкий',
  epic: 'Эпический',
  legendary: 'Легендарный',
  mythic: 'Мифический',
};

const colors: Record<string, string> = {
  common: '#a0a0a0',
  uncommon: '#42d392',
  rare: '#38a8ff',
  superrare: '#6574ff',
  epic: '#bd65ff',
  legendary: '#ffb52e',
  mythic: '#ff4778',
};

const money = (value: number) =>
  Number(value).toLocaleString('ru-RU') + ' ₽';

export async function marketApi(
  initData: string,
  action: string,
  payload: Record<string, unknown> = {}
) {
  const response = await fetch(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      initData,
      action,
      ...payload,
    }),
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error || 'Ошибка рынка');
  }

  return result.data;
}

export function Market({ initData, onRefresh }: Props) {
  const [type, setType] = useState<ItemType>('plate');
  const [mine, setMine] = useState(false);
  const [search, setSearch] = useState('');
  const [rarity, setRarity] = useState('');
  const [sort, setSort] = useState('newest');
  const [items, setItems] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<Listing | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setItems([]);

    const timer = window.setTimeout(async () => {
      try {
        const data = await marketApi(initData, 'list', {
          itemType: type,
          mine,
          search,
          rarity: rarity || null,
          sort,
          offset: 0,
        });

        if (active) {
          setItems(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : 'Ошибка загрузки');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [initData, type, mine, search, rarity, sort, version]);

  async function completeDeal() {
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
          : 'Покупка успешно совершена!'
      );

      setSelected(null);
      setVersion(v => v + 1);

      try {
        await onRefresh();
      } catch {
        setNotice('Сделка выполнена. Обнови приложение.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка сделки');
      setSelected(null);
      setVersion(v => v + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="market-page">
      <header className="market-header">
        <small>ТОРГОВАЯ ПЛОЩАДКА</small>
        <h2>Рынок</h2>
        <p>Покупай и продавай номера и автомобили.</p>
        <span>Комиссия продавца — 5%</span>
      </header>

      <div className="market-tabs">
        <button
          className={type === 'plate' ? 'active' : ''}
          onClick={() => setType('plate')}
        >
          Номера
        </button>
        <button
          className={type === 'car' ? 'active' : ''}
          onClick={() => setType('car')}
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

      <input
        className="market-search"
        placeholder={type === 'plate' ? 'Поиск номера' : 'Поиск автомобиля'}
        value={search}
        onChange={e => setSearch(e.target.value)}
      />

      <div className="market-filters">
        <select
          value={rarity}
          onChange={e => setRarity(e.target.value)}
        >
          <option value="">Все редкости</option>
          {Object.entries(rarities).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>

        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
        >
          <option value="newest">Сначала новые</option>
          <option value="price_asc">Сначала дешёвые</option>
          <option value="price_desc">Сначала дорогие</option>
        </select>
      </div>

      <button
        className="market-refresh"
        onClick={() => setVersion(v => v + 1)}
        disabled={loading || busy}
      >
        ↻ Обновить объявления
      </button>

      {error && <div className="market-error">{error}</div>}
      {notice && <div className="market-notice">{notice}</div>}

      {loading ? (
        <div className="market-empty">Загрузка рынка...</div>
      ) : items.length === 0 ? (
        <div className="market-empty">
          {mine ? 'У тебя пока нет объявлений' : 'Объявлений пока нет'}
        </div>
      ) : (
        <div className="market-list">
          {items.map(item => (
            <article
              className="market-card"
              key={item.id}
              style={{
                borderColor: colors[item.rarity] || '#555',
              }}
            >
              <small style={{ color: colors[item.rarity] }}>
                {rarities[item.rarity] || item.rarity}
              </small>

              {item.item_type === 'car' ? (
                <>
                  <img
                    className="market-car"
                    src={
                      import.meta.env.BASE_URL +
                      'assets/cars/' +
                      encodeURIComponent(item.item_name) +
                      '.png'
                    }
                    alt={item.item_name}
                    loading="lazy"
                  />
                  <h3>{item.item_name.replace(/_/g, ' ').toUpperCase()}</h3>
                </>
              ) : (
                <div className="market-plate">
                  {item.item_name}
                </div>
              )}

              <div className="market-seller">
                {item.is_mine
                  ? 'Твоё объявление'
                  : 'Продавец: ' + (item.seller_name || 'Игрок')}
              </div>

              <strong className="market-price">
                {money(item.price)}
              </strong>

              <button
                className="market-buy"
                disabled={busy}
                onClick={() => setSelected(item)}
              >
                {item.is_mine ? 'Снять с продажи' : 'Купить'}
              </button>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div className="market-overlay">
          <div
            className="market-dialog"
            role="dialog"
            aria-modal="true"
          >
            <h3>
              {selected.is_mine
                ? 'Снять объявление?'
                : 'Подтверждение покупки'}
            </h3>

            <p>{selected.item_name.replace(/_/g, ' ')}</p>

            <strong>{money(selected.price)}</strong>

            <p>
              {selected.is_mine
                ? 'Предмет останется в твоей коллекции.'
                : 'Предмет будет добавлен в твой гараж.'}
            </p>

            <button
              className="market-buy"
              disabled={busy}
              onClick={() => void completeDeal()}
            >
              {busy ? 'Обработка...' : 'Подтвердить'}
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

