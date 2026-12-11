import { Link } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';

export function ClosingCta() {
  const t = useT();
  return (
    <div className="mt-2 mb-12 flex flex-col items-start justify-between gap-6 rounded-[10px] bg-card p-[26px] shadow-[inset_0_0_0_1px_var(--border),0_6px_18px_-6px_rgba(60,50,30,.16)] md:mb-16 md:flex-row md:items-center md:px-9 md:py-8">
      <div>
        <h2 className="font-heading text-[30px] font-medium tracking-[-0.02em]">{t.closing.title}</h2>
        <p className="mt-1 text-muted-foreground">{t.closing.body}</p>
      </div>
      <Link to="/?practice" className={cn(buttonVariants({ size: 'lg' }), 'h-12 px-6 text-base')}>{t.closing.cta}</Link>
    </div>
  );
}
