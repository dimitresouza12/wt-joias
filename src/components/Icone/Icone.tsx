import styles from "./Icone.module.css";

/** Conjunto de ícones do painel (traço fino, 24 px). Decorativos: quem usa põe o texto ao lado ou um aria-label no botão. */
const D: Record<string, React.ReactNode> = {
  inicio: <><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /><path d="M10 19.5v-5h4v5" /></>,
  pedidos: <><path d="M5 7h14l-1.2 12.5H6.2L5 7Z" /><path d="M9 7V6a3 3 0 0 1 6 0v1" /></>,
  vendas: <><path d="M4 19V5" /><path d="M4 19h16" /><path d="m7.5 14 3.5-4 3 2.5 4.5-6" /></>,
  produtos: <><path d="m12 3 8 5.5-3 9.5H7L4 8.5 12 3Z" /><path d="M4 8.5h16" /><path d="m9 8.5 3 9.5 3-9.5" /></>,
  estoque: <><path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4V8Z" /><path d="m3.5 8 8.5 4 8.5-4" /><path d="M12 12v8" /></>,
  categorias: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
  config: <><circle cx="12" cy="12" r="3" /><path d="M19.4 14.5a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  sair: <><path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H9" /><path d="m16 8 4 4-4 4" /><path d="M20 12H9" /></>,
  loja: <><path d="M4 9.5 5.5 4h13L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12v8h13v-8" /></>,
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  fechar: <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>,
  alta: <><path d="m6 14 6-6 6 6" /></>,
  baixa: <><path d="m6 10 6 6 6-6" /></>,
  alerta: <><path d="M12 3.5 2.8 19.5h18.4L12 3.5Z" /><path d="M12 10v4.5" /><path d="M12 17.5v.01" /></>,
  relogio: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  caminhao: <><path d="M3 6.5h11v9.5H3z" /><path d="M14 9.5h4l3 3.5v3h-7" /><circle cx="7.5" cy="17" r="1.7" /><circle cx="17" cy="17" r="1.7" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  pix: <><path d="m12 3.2 3.4 3.4a2.4 2.4 0 0 1 0 3.4L12 13.4 8.6 10a2.4 2.4 0 0 1 0-3.4L12 3.2Z" /><path d="m12 20.8-3.4-3.4a2.4 2.4 0 0 1 0-3.4L12 10.6l3.4 3.4a2.4 2.4 0 0 1 0 3.4L12 20.8Z" /></>,
  cartao: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18" /><path d="M7 15h3" /></>,
  olho: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  baixar: <><path d="M12 4v11" /><path d="m7.5 11 4.5 4.5 4.5-4.5" /><path d="M5 20h14" /></>,
  lixeira: <><path d="M4.5 7h15" /><path d="M9.5 7V4.8h5V7" /><path d="M6.5 7l.9 12.5h9.2L17.5 7" /><path d="M10 10.5v5.5M14 10.5v5.5" /></>,
  cupom: <><path d="M3 8.5A2.5 2.5 0 0 0 5.5 6h13A2.5 2.5 0 0 0 21 8.5v2a1.5 1.5 0 0 0 0 3v2a2.5 2.5 0 0 0-2.500 2.500h-13A2.500 2.500 0 0 0 3 15.500v-2a1.500 1.500 0 0 0 0-3v-2Z" /><path d="m9.500 14.500 5-5" /><path d="M9.800 9.800v.01M14.200 14.200v.01" /></>,
  cadeado: <><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  mais: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  menos: <><path d="M5 12h14" /></>,
  celular: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  grade: <><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>,
  camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7H8l1.4-2h5.2L16 7h2.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z" /><circle cx="12" cy="13" r="3.4" /></>,
  pessoas: <><circle cx="9" cy="8.5" r="3.2" /><path d="M3 19.5c.4-3.4 3-5.5 6-5.5s5.6 2.1 6 5.5" /><path d="M16 5.6a3.2 3.2 0 0 1 0 5.8" /><path d="M17.5 14.3c2 .6 3.2 2.3 3.5 5.2" /></>,
  lapis: <><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z" /><path d="m14 7 3 3" /></>,
  galeria: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 3.5 3 3-2.5L20 16" /></>,
  sol: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" /></>,
  lua: <><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" /></>,
};

export type NomeIcone = keyof typeof D;

export default function Icone({ nome, tamanho = 20, className }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg className={`${styles.icone} ${className ?? ""}`} width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {D[nome]}
    </svg>
  );
}
