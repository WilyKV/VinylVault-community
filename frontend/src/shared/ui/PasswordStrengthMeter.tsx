interface PasswordStrengthMeterProps {
  password: string;
}

interface StrengthCriteria {
  label: string;
  met: boolean;
}

function getStrengthCriteria(password: string): StrengthCriteria[] {
  return [
    { label: 'Au moins 12 caractères', met: password.length >= 12 },
    { label: 'Une majuscule (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'Une minuscule (a-z)', met: /[a-z]/.test(password) },
    { label: 'Un chiffre (0-9)', met: /[0-9]/.test(password) },
    { label: 'Un caractère spécial (!@#...)', met: /[\W_]/.test(password) },
  ];
}

function getStrengthLevel(metCount: number): { label: string; color: string; bars: number } {
  if (metCount <= 1) return { label: 'Très faible', color: 'bg-red-500', bars: 1 };
  if (metCount === 2) return { label: 'Faible', color: 'bg-orange-500', bars: 2 };
  if (metCount === 3) return { label: 'Moyen', color: 'bg-yellow-500', bars: 3 };
  if (metCount === 4) return { label: 'Fort', color: 'bg-green-400', bars: 4 };
  return { label: 'Très fort', color: 'bg-green-500', bars: 5 };
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  if (!password) return null;

  const criteria = getStrengthCriteria(password);
  const metCount = criteria.filter((c) => c.met).length;
  const strength = getStrengthLevel(metCount);

  return (
    <div className="mt-2 space-y-2">
      {/* Barre de force */}
      <div className="flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
              i < strength.bars ? strength.color : 'bg-slate-600'
            }`}
          />
        ))}
      </div>

      <p className={`text-xs font-medium ${strength.bars >= 4 ? 'text-green-400' : strength.bars === 3 ? 'text-yellow-400' : 'text-red-400'}`}>
        {strength.label}
      </p>

      {/* Critères manquants */}
      {metCount < 5 && (
        <ul className="space-y-1">
          {criteria.filter((c) => !c.met).map((c) => (
            <li key={c.label} className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className="w-3 h-3 rounded-full border border-slate-500 flex-shrink-0" />
              {c.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default PasswordStrengthMeter;
