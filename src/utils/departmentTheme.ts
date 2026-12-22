export interface DepartmentStyle {
  text: string;
  bar: string;
  topBorder: string;
  activeButton: string;
  hoverBorder: string;
  avatarTone: string;
}

const DEFAULT_STYLE: DepartmentStyle = {
  text: 'text-indigo-700',
  bar: 'bg-indigo-600',
  topBorder: 'border-t-indigo-500',
  activeButton: 'bg-indigo-600 text-white border-indigo-600',
  hoverBorder: 'hover:border-indigo-300',
  avatarTone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const DEPARTMENT_STYLES: Record<string, DepartmentStyle> = {
  Engineering: {
    text: 'text-indigo-700',
    bar: 'bg-indigo-600',
    topBorder: 'border-t-indigo-500',
    activeButton: 'bg-indigo-600 text-white border-indigo-600',
    hoverBorder: 'hover:border-indigo-300',
    avatarTone: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  Product: {
    text: 'text-violet-700',
    bar: 'bg-violet-600',
    topBorder: 'border-t-violet-500',
    activeButton: 'bg-violet-600 text-white border-violet-600',
    hoverBorder: 'hover:border-violet-300',
    avatarTone: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  Design: {
    text: 'text-rose-700',
    bar: 'bg-rose-600',
    topBorder: 'border-t-rose-500',
    activeButton: 'bg-rose-600 text-white border-rose-600',
    hoverBorder: 'hover:border-rose-300',
    avatarTone: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  Operations: {
    text: 'text-amber-700',
    bar: 'bg-amber-600',
    topBorder: 'border-t-amber-500',
    activeButton: 'bg-amber-600 text-white border-amber-600',
    hoverBorder: 'hover:border-amber-300',
    avatarTone: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  People: {
    text: 'text-teal-700',
    bar: 'bg-teal-600',
    topBorder: 'border-t-teal-500',
    activeButton: 'bg-teal-600 text-white border-teal-600',
    hoverBorder: 'hover:border-teal-300',
    avatarTone: 'bg-teal-50 text-teal-700 border-teal-200',
  },
  Finance: {
    text: 'text-emerald-700',
    bar: 'bg-emerald-600',
    topBorder: 'border-t-emerald-500',
    activeButton: 'bg-emerald-600 text-white border-emerald-600',
    hoverBorder: 'hover:border-emerald-300',
    avatarTone: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export function getDepartmentStyle(department: string): DepartmentStyle {
  return DEPARTMENT_STYLES[department] ?? DEFAULT_STYLE;
}
