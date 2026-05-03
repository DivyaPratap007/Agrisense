import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ImageOff, Search, ShoppingCart, SlidersHorizontal, Star } from 'lucide-react';
import { marketplaceApi } from '../../api/endpoints';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

const cropTypes = ['Tomato', 'Rice', 'Wheat', 'Onion', 'Corn', 'Chilli'];
const regions = ['', 'Nashik', 'Punjab', 'Karnataka'];

function Rating({ value, count }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold text-amber">
      <Star className="h-4 w-4 fill-current" />
      {value || 'New'} {count ? <span className="text-slate-500 dark:text-slate-300">({count})</span> : null}
    </span>
  );
}

function ProductCard({ product }) {
  const { addItem } = useCart();
  const { pushToast } = useToast();
  const handleAdd = () => {
    addItem(product, 1);
    pushToast('Added to cart', 'success');
  };

  return (
    <article className="panel overflow-hidden rounded-md">
      <Link to={`/marketplace/${product.id}`} className="block aspect-[4/3] bg-slate-100 dark:bg-white/10">
        {product.image_url ? (
          <img src={product.image_url} alt={product.title} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full place-items-center text-slate-400">
            <ImageOff className="h-10 w-10" />
          </div>
        )}
      </Link>
      <div className="p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="rounded-md bg-leaf/10 px-2 py-1 text-xs font-extrabold text-leaf dark:text-emerald-300">{product.crop_type}</span>
          <Rating value={product.avg_rating} count={product.review_count} />
        </div>
        <Link to={`/marketplace/${product.id}`} className="line-clamp-2 text-lg font-extrabold hover:text-forest dark:hover:text-emerald-300">
          {product.title}
        </Link>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          {product.farmer?.name} - {product.region}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xl font-extrabold">Rs {product.price_per_kg}/kg</p>
          <button className="btn-primary h-10 px-3" onClick={handleAdd}>
            <ShoppingCart className="h-4 w-4" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
}

export default function MarketplaceBrowse() {
  const [products, setProducts] = useState([]);
  const [selectedCrops, setSelectedCrops] = useState([]);
  const [region, setRegion] = useState('');
  const [maxPrice, setMaxPrice] = useState(100);
  const [loading, setLoading] = useState(true);
  const { pushToast } = useToast();

  const params = useMemo(
    () => ({ crop_type: selectedCrops.join(','), region, min_price: 0, max_price: maxPrice }),
    [selectedCrops, region, maxPrice],
  );

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const data = await marketplaceApi.products(params);
        setProducts(data);
      } catch (error) {
        pushToast(error.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params, pushToast]);

  const toggleCrop = (crop) => {
    setSelectedCrops((current) => (current.includes(crop) ? current.filter((item) => item !== crop) : [...current, crop]));
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-extrabold">Marketplace</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">Buy fresh crop lots directly from verified farmers.</p>
        </div>
        <div className="field flex max-w-md items-center gap-2">
          <Search className="h-4 w-4 text-slate-400" />
          <span className="text-sm text-slate-500">Browse listings by crop, region, and price</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="panel h-fit rounded-md p-4">
          <div className="mb-4 flex items-center gap-2 font-extrabold">
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </div>
          <div className="space-y-3">
            {cropTypes.map((crop) => (
              <label key={crop} className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={selectedCrops.includes(crop)} onChange={() => toggleCrop(crop)} />
                {crop}
              </label>
            ))}
          </div>
          <label className="label mt-5 block">Region</label>
          <select className="field mt-2" value={region} onChange={(event) => setRegion(event.target.value)}>
            {regions.map((item) => (
              <option key={item} value={item}>
                {item || 'All regions'}
              </option>
            ))}
          </select>
          <label className="label mt-5 block">Max price: Rs {maxPrice}/kg</label>
          <input className="mt-3 w-full" type="range" min="10" max="150" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
        </aside>

        <section>
          {loading ? (
            <LoadingSkeleton rows={6} />
          ) : products.length ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="panel grid min-h-80 place-items-center rounded-md p-8 text-center">
              <div>
                <ImageOff className="mx-auto h-16 w-16 text-slate-300" />
                <h2 className="mt-4 text-xl font-extrabold">No products found</h2>
                <p className="mt-2 text-slate-600 dark:text-slate-300">Try clearing a filter or widening the price range.</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
