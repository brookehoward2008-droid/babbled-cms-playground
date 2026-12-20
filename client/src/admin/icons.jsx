function Icon({ children, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const Icons = {
  search: (props) => <Icon {...props}><circle cx="11" cy="11" r="6.5" /><path d="M16 16.5 20 20.5" /></Icon>,
  external: (props) => <Icon {...props}><path d="M14 5h5v5" /><path d="M10 14 19 5" /><path d="M19 13.5V19H5V5h5.5" /></Icon>,
  menu: (props) => <Icon {...props}><path d="M4 7h16M4 12h16M4 17h16" /></Icon>,
  close: (props) => <Icon {...props}><path d="M6 6l12 12M18 6 6 18" /></Icon>,
  plus: (props) => <Icon {...props}><path d="M12 5v14M5 12h14" /></Icon>,
  image: (props) => <Icon {...props}><rect x="4" y="5" width="16" height="14" rx="1.5" /><path d="m8 15 2.5-3 2 2.5L16 11l4 4" /></Icon>,
  link: (props) => <Icon {...props}><path d="M9.5 14.5 14.5 9.5" /><path d="M8 12H6.5A3.5 3.5 0 0 1 6.5 5H10" /><path d="M16 12h1.5A3.5 3.5 0 0 0 17.5 19H14" /></Icon>,
  list: (props) => <Icon {...props}><path d="M9 7h11M9 12h11M9 17h11" /><path d="M5 7h.01M5 12h.01M5 17h.01" /></Icon>,
  quote: (props) => <Icon {...props}><path d="M7 17h4V9H6v4h3c0 2-1 3-2 4Zm9 0h4V9h-5v4h3c0 2-1 3-2 4Z" /></Icon>,
  up: (props) => <Icon {...props}><path d="M12 19V6M6 11l6-6 6 6" /></Icon>,
  down: (props) => <Icon {...props}><path d="M12 5v13M6 13l6 6 6-6" /></Icon>,
  check: (props) => <Icon {...props}><path d="M5 12.5 9.5 17 19 7.5" /></Icon>,
};
