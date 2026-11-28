import { Link, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/hooks';
import { Spinner, Alert } from '../../components/ui';

interface Article {
  title: string;
  body: string;
  category: string;
}

export default function HelpArticle() {
  const { slug = '' } = useParams();
  const { data, loading, error } = useLoad<Article>(() => api(`/public/help/${slug}`), [slug]);

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link to="/help" className="text-sm text-brand-600 hover:underline">← Help center</Link>
      {loading ? (
        <div className="mt-10 flex justify-center"><Spinner className="h-8 w-8" /></div>
      ) : error ? (
        <div className="mt-6"><Alert>{error}</Alert></div>
      ) : (
        <article className="mt-6">
          <h1 className="text-3xl font-bold text-slate-900">{data?.title}</h1>
          <p className="mt-6 whitespace-pre-line leading-relaxed text-slate-700">{data?.body}</p>
        </article>
      )}
    </div>
  );
}
