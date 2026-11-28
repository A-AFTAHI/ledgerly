import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { Spinner } from '../../components/ui';

interface Article {
  slug: string;
  title: string;
  category: string;
}

export default function Help() {
  const { data, loading } = useLoad<{ items: Article[] }>(() => api('/public/help'), []);
  const byCategory: Record<string, Article[]> = {};
  (data?.items || []).forEach((a) => {
    (byCategory[a.category] ||= []).push(a);
  });

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-bold text-slate-900">Help center</h1>
      <p className="mt-2 text-slate-600">Guides and answers to common questions.</p>
      {loading ? (
        <div className="mt-10 flex justify-center"><Spinner className="h-8 w-8" /></div>
      ) : (
        <div className="mt-10 space-y-8">
          {Object.entries(byCategory).map(([cat, arts]) => (
            <div key={cat}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">{cat}</h2>
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {arts.map((a) => (
                  <li key={a.slug}>
                    <Link to={`/help/${a.slug}`} className="block px-4 py-3 text-slate-700 hover:bg-slate-50">
                      {a.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
