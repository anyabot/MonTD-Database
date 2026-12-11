import { Link } from 'react-router-dom';
import { EmptyState } from '@altterisk/game-hub';
import { NOT_FOUND_META } from '../meta';
import { usePageMeta } from '../usePageMeta';
import { tx } from '../i18n';

export default function NotFound() {
  usePageMeta(NOT_FOUND_META);
  return (
    <>
      <h1 className="montd-visually-hidden">{tx('Not found', '見つかりません')}</h1>
      <EmptyState title={tx('Page not found', 'ページが見つかりません')} hint={tx('This address does not match any page.', 'このアドレスのページはありません。')} action={<Link className="hub-btn" to="/">{tx('Home', 'ホーム')}</Link>} />
    </>
  );
}
