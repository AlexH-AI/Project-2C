import { useId, useState, useSyncExternalStore } from 'react';
import type { Language } from '@p2c/domain';
import { Mark, PickCards } from '@p2c/ui';
import { useAppData, useSaveStatus, useTables } from '../data/AppDataContext';
import { t, tIn } from '../i18n';
import { appLanguage, changeLanguage, type LanguageRefusal } from '../i18n/language';
import { useJobs } from '../shell/background-jobs';
import { useMasked } from '../shell/NameMask';
import { parseHash, routeToHash } from '../shell/routes';
import { SETTINGS_SECTION } from './classes';
import { currencyName } from './money-view';
import { languageCards, noticeOf, runningWork } from './settings-language-view';

/**
 * "Ngôn ngữ / Language", in both languages whichever the app speaks, so that who picked the wrong
 * one still finds it (mockup ngon-ngu-tien-te.html `#settings`).
 */
export function LanguageName() {
  return (
    <span>
      <span lang="vi">{tIn('vi', 'setup.step.language')}</span>
      {t('sep.slash')}
      <span lang="en">{tIn('en', 'setup.step.language')}</span>
    </span>
  );
}

/** Loads the page again, back on this section unless the user has left Cài đặt since the click. */
function reload() {
  if (parseHash(window.location.hash)?.screen === 'settings') {
    const here = routeToHash({ screen: 'settings', section: 'language' });
    window.history.replaceState(window.history.state, '', here);
  }
  window.location.reload();
}

/**
 * Settings → Ngôn ngữ / Language (G-16b; mockup ngon-ngu-tien-te.html `#settings`, `#states`): a
 * card changes the language at once, by a reload (`changeLanguage`). What stopped it is said over
 * the cards for as long as it holds: work a reload would drop, by its name, or changes not saved.
 * The currency below only says why Vietnamese may be off; it is Dữ liệu's.
 */
export function LanguageSection() {
  const { ai, currency, hasFile, saves } = useAppData();
  const { customers } = useTables();
  const { failed } = useSaveStatus();
  const jobs = useJobs();
  const masked = useMasked();
  useSyncExternalStore(jobs.subscribe, jobs.list);
  useSyncExternalStore(ai.jobs.subscribe, ai.jobs.running);
  const [refusal, setRefusal] = useState<LanguageRefusal>();
  const id = useId();

  const nameOf = (customerId: string | undefined) =>
    masked.name(customers.find((customer) => customer.id === customerId)?.name ?? '');
  // The work of now, also at the click and once the last save ended.
  const work = () => runningWork(jobs.list(), ai.jobs.running(), nameOf);
  const notice = noticeOf(refusal, work(), failed);

  const choose = async (language: Language) => {
    setRefusal(undefined);
    setRefusal(await changeLanguage(language, { saves, working: () => work().length > 0, reload }));
  };

  return (
    <>
      <section aria-labelledby={`${id}-title`} data-part className="flex flex-col gap-3.5">
        <h2 id={`${id}-title`} className="m-0 text-xl font-semibold">
          <LanguageName />
        </h2>
        {notice && (
          <div
            role="alert"
            className="flex gap-2.5 rounded-field bg-danger/12 px-3.25 py-2.75 text-md inset-ring inset-ring-danger/35"
          >
            <Mark of="alert" stroke={2} className="mt-0.5 size-4 shrink-0 text-danger" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <b className="font-semibold">{t('settings.language.refused')}</b>
              <span className="text-fg-2">{notice}</span>
            </div>
          </div>
        )}
        <div className="max-w-155">
          <PickCards
            labelledBy={`${id}-title`}
            describedBy={`${id}-how`}
            columns={2}
            options={languageCards(appLanguage(), currency).map((card) => ({
              value: card.language,
              title: <span lang={card.language}>{card.name}</span>,
              aside: card.inUse && t('settings.language.inUse'),
              text: card.text,
              unavailable: card.off,
              lang: card.language === 'en' ? 'en' : undefined,
            }))}
            value={appLanguage()}
            onChange={(language) => void choose(language)}
          />
        </div>
        <p id={`${id}-how`} className="m-0 max-w-155 text-sm text-fg-2">
          {t(hasFile ? 'settings.language.how' : 'settings.language.howWeb')}
        </p>
      </section>
      <div className={`${SETTINGS_SECTION} text-sm`}>
        <b className="block text-md">
          {t('settings.language.currency', { currency: currencyName(currency) })}
        </b>
        <span className="text-fg-2">{t('settings.language.currencyNote')}</span>
      </div>
    </>
  );
}
