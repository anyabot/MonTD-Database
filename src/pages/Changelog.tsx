import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChangelogDialog as HubChangelogDialog, PageHeader, ReleaseList } from '@altterisk/game-hub';
import { RELEASES, isFreshVisitor, latestKey, markSeen, restoreSeen, useShouldShow } from '../changelog';
import { tx } from '../i18n';

/** Once per release: the latest release's notes. A first-ever visitor is not shown it. */
export function ChangelogDialog() {
  const key = latestKey();
  useEffect(() => { restoreSeen(); }, []);
  const unseen = useShouldShow(key);
  const fresh = isFreshVisitor();
  // a first-ever visitor has nothing to catch up on: record the release silently
  useEffect(() => {
    if (fresh && unseen) markSeen(key);
  }, [fresh, unseen, key]);
  return (
    <HubChangelogDialog open={unseen && !fresh} onClose={() => markSeen(key)} releases={RELEASES} title={tx("What's new", '更新情報')} closeLabel={tx('Close', '閉じる')}
      footer={<Link to="/changelog" onClick={() => markSeen(key)}>{tx('All changes', 'すべての更新')}</Link>} />
  );
}

export default function Changelog() {
  // reading the page counts as seeing the latest release: the menu badge and the popup go away
  useEffect(() => { restoreSeen(); markSeen(latestKey()); }, []);
  return (
    <div className="montd-stack">
      <PageHeader title={tx("What's new", '更新情報')} subtitle={tx('New features, newest first.', '新機能を新しい順に。')} />
      <ReleaseList releases={RELEASES} />
    </div>
  );
}
