/** 선 아이콘(lucide). 장식용이라 화면 낭독기에서는 숨기고, 항상 글자와 함께 쓴다. */
import {
  BookOpen, CalendarDays, Cake, ChevronRight, Cloud, CloudRain, Coins, createElement, HeartHandshake, PawPrint, Sunrise, Heart, HeartPulse, House, Lightbulb,
  CircleCheck, TriangleAlert, Lock, Mail, ChartSpline, Bell,
  Anchor, Crown, Droplets, Eye, Flame, Flower2, Footprints, Globe, Lamp, Link, Megaphone, MoonStar, PawPrint as Paw, RefreshCw, Scale, Sprout, Star, Swords, WandSparkles, Zap, BookMarked, MessageCircle, Send, Settings, Smartphone, Sparkles, Sun, Users, Volume2, WalletCards, ScanFace, Hand, Camera, type IconNode,
} from "lucide";

const ICONS = {
  today: Sun, reading: BookOpen, calendar: CalendarDays, tarot: WalletCards, settings: Settings,
  health: HeartPulse, money: Coins, family: House, love: Heart, friend: Users,
  tip: Lightbulb, speak: Volume2, share: Send, spark: Sparkles, cake: Cake, lock: Lock, mail: Mail, chat: MessageCircle, phone: Smartphone,
  clear: Sun, cloud: Cloud, rain: CloudRain, match: HeartHandshake, zodiac: PawPrint, newyear: Sunrise, go: ChevronRight, check: CircleCheck, warn: TriangleAlert,
  t0: Footprints, t1: WandSparkles, t2: Eye, t3: Flower2, t4: Crown, t5: BookMarked, t6: Heart, t7: Swords, t8: Paw, t9: Lamp, t10: RefreshCw,
  t11: Scale, t12: Anchor, t13: Sprout, t14: Droplets, t15: Link, t16: Zap, t17: Star, t18: MoonStar, t19: Sun, t20: Megaphone, t21: Globe,
  flame: Flame, dream: MoonStar, graph: ChartSpline, bell: Bell, scan: ScanFace, hand: Hand, camera: Camera,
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
