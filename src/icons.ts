/** 선 아이콘(lucide). 장식용이라 화면 낭독기에서는 숨기고, 항상 글자와 함께 쓴다. */
import {
  Briefcase,
  BookOpen, Cookie, CalendarDays, CalendarRange, IdCard, Cake, ChevronLeft, ChevronRight, Cloud, CloudRain, Coins, createElement, HeartHandshake, PawPrint, Sunrise, Heart, HeartPulse, House, Lightbulb,
  CircleCheck, TriangleAlert, Lock, Mail, ChartSpline, Bell,
  Flame, MoonStar, MessageCircle, Send, Settings, Smartphone, Sparkles, Sun, Users, Volume2, WalletCards, ScanFace, Hand, Camera, type IconNode, Type, LayoutList, Palette, Star, Archive, Info,
} from "lucide";

const ICONS = {
  today: Sparkles, reading: BookOpen, calendar: CalendarDays, tarot: WalletCards, settings: Settings,
  health: HeartPulse, money: Coins, family: House, love: Heart, friend: Users, work: Briefcase,
  tip: Lightbulb, speak: Volume2, share: Send, spark: Sparkles, cake: Cake, lock: Lock, mail: Mail, chat: MessageCircle, phone: Smartphone,
  clear: Sun, cloud: Cloud, rain: CloudRain, match: HeartHandshake, zodiac: PawPrint, newyear: Sunrise, go: ChevronRight, prev: ChevronLeft, next: ChevronRight, check: CircleCheck, warn: TriangleAlert,
  t18: MoonStar, textsize: Type, layout: LayoutList, palette: Palette, star: Star, archive: Archive, info: Info,
  week: CalendarRange, month: MoonStar, saju: IdCard,
  cookie: Cookie, flame: Flame, dream: MoonStar, graph: ChartSpline, bell: Bell, scan: ScanFace, hand: Hand, camera: Camera,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName): SVGElement {
  const svg = createElement(ICONS[name]);
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  return svg;
}

export function withIcon<T extends HTMLElement>(node: T, name: IconName): T {
  node.prepend(icon(name));
  return node;
}
