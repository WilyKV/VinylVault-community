import { useId } from 'react';
import type { CatalogueEditionValues } from './CatalogueEditionFields';
import { CatalogueGenreField } from './CatalogueGenreField';

export interface ContributionEdition extends CatalogueEditionValues {
  year: string;
  label: string;
  genre: string;
}

const regionCodes = `
AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI
BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN
CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK
FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM
HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN
KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK
ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP
NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF
TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI
VN VU WF WS YE YT ZA ZM ZW
`.trim().split(/\s+/);
const regionNames = new Intl.DisplayNames(['fr'], { type: 'region' });
const countries = [...new Set(regionCodes.map(code => regionNames.of(code) ?? code))].sort((a, b) => a.localeCompare(b, 'fr'));
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('fr').trim();
const fieldClass = 'mt-1.5 w-full rounded-xl border border-slate-600 bg-slate-950/60 px-3 py-2.5 text-white focus:border-amber-400 focus:outline-none';
const discSizes = [
  { value: '7', size: 'h-10 w-10' },
  { value: '10', size: 'h-[3.25rem] w-[3.25rem]' },
  { value: '12', size: 'h-16 w-16' },
];

export function ContributionEditionStep({ value, onChange }: { value: ContributionEdition; onChange: (value: ContributionEdition) => void }) {
  const countryList = useId();
  const prefix = normalize(value.editionCountry);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="rounded-2xl border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-200">
          Année de l’édition
          <input value={value.year} onChange={event => onChange({ ...value, year: event.target.value.replace(/\D/g, '') })}
            type="text" inputMode="numeric" pattern="(19[0-9]{2}|20[0-9]{2}|2100)" maxLength={4} placeholder="1977"
            title="Saisis une année entre 1900 et 2100" className={`${fieldClass} font-mono text-3xl tracking-[.2em] tabular-nums`} />
        </label>
        <label className="rounded-2xl border border-slate-700 bg-slate-800/60 p-3 text-sm text-slate-200">
          Pays de l’édition
          <input value={value.editionCountry} onChange={event => onChange({ ...value, editionCountry: event.target.value })}
            list={countryList} maxLength={100} placeholder="Tape les premières lettres" autoComplete="off" className={fieldClass} />
          <datalist id={countryList}>
            {countries.filter(country => normalize(country).startsWith(prefix)).map(country => <option key={country} value={country} />)}
          </datalist>
        </label>
        <label className="text-sm text-slate-200">
          Label
          <input value={value.label} onChange={event => onChange({ ...value, label: event.target.value })} maxLength={255} className={fieldClass} />
        </label>
        <label className="text-sm text-slate-200">
          Référence catalogue
          <input value={value.catalogueNumber} onChange={event => onChange({ ...value, catalogueNumber: event.target.value })} maxLength={100} className={fieldClass} />
        </label>
        <CatalogueGenreField value={value.genre} onChange={genre => onChange({ ...value, genre })} />
      </div>
      <fieldset className="rounded-2xl border border-slate-700 bg-slate-800/60 p-3">
        <legend className="px-2 text-sm font-medium text-slate-200">Diamètre du disque</legend>
        <div className="grid grid-cols-3 gap-2">
          {discSizes.map(({ value: size, size: dimensions }) => (
            <button type="button" aria-pressed={value.recordSize === size} key={size}
              onClick={() => onChange({ ...value, recordSize: value.recordSize === size ? '' : size })}
              className="group flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-950/60 p-1.5 text-xs text-slate-200 transition-colors hover:border-amber-400/50 aria-pressed:border-amber-400 aria-pressed:bg-amber-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
              <span aria-hidden="true" className={`${dimensions} grid place-items-center rounded-full border border-slate-500 bg-[repeating-radial-gradient(circle,#253344_0px,#121a25_2px,#141e2b_5px)] shadow-sm transition-transform motion-safe:group-hover:scale-105 motion-safe:group-aria-pressed:scale-110`}>
                <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-200 font-semibold text-slate-950">{size}</span>
              </span>
              {size} pouces
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
