import type { ReactNode } from "react";
import {
  AppWindowIcon,
  BarChart3Icon,
  BlendIcon,
  BlocksIcon,
  BracesIcon,
  BriefcaseBusinessIcon,
  ClockIcon,
  CoinsIcon,
  Code2Icon,
  CookieIcon,
  DicesIcon,
  EraserIcon,
  ExpandIcon,
  Gamepad2Icon,
  Grid2x2Icon,
  ImageIcon,
  JoystickIcon,
  KeyRoundIcon,
  LeafIcon,
  MapPinnedIcon,
  MapPinOffIcon,
  MonitorIcon,
  SearchCheckIcon,
  ScanFaceIcon,
  PaletteIcon,
  PenLineIcon,
  QrCodeIcon,
  ShoppingBagIcon,
  SmileIcon,
  TimerIcon,
  WalletIcon,
} from "lucide-react";
import type { Messages } from "@/lib/i18n";

export type CatalogTool = {
  title: string;
  summary: string;
  href: string;
  icon: ReactNode;
};

type CatalogGroup = {
  id: keyof Messages["tools"]["groups"];
  icon: ReactNode;
  tools: CatalogTool[];
};

export function toolGroups(messages: Messages): CatalogGroup[] {
  return [
    {
      id: "creative",
      icon: <PaletteIcon />,
      tools: [
        { ...messages.tools.pixelAvatar, href: "/tools/pixel-avatar", icon: <Grid2x2Icon /> },
        { ...messages.tools.randomName, href: "/tools/random-name", icon: <DicesIcon /> },
        { ...messages.tools.paletteStudio, href: "/tools/color-palette-generator", icon: <PaletteIcon /> },
        { ...messages.tools.gradientWallpaper, href: "/tools/gradient-wallpaper-generator", icon: <BlendIcon /> },
        { ...messages.tools.emojiFaviconGenerator, href: "/tools/emoji-favicon-generator", icon: <AppWindowIcon /> },
        { ...messages.tools.emojiWallpaper, href: "/tools/emoji-wallpaper", icon: <SmileIcon /> },
        { ...messages.tools.imageStudio, href: "/tools/image-converter", icon: <ImageIcon /> },
        { ...messages.tools.metadataCleaner, href: "/tools/photo-metadata-remover", icon: <EraserIcon /> },
        { ...messages.tools.aiLabelRemover, href: "/tools/remove-ai-label", icon: <ScanFaceIcon /> },
        { ...messages.tools.locationRemover, href: "/tools/remove-location-from-photos", icon: <MapPinOffIcon /> },
        { ...messages.tools.upscaler, href: "/tools/image-upscaler", icon: <ExpandIcon /> },
        { ...messages.tools.asciiArt, href: "/tools/ascii-art-generator", icon: <BracesIcon /> },
      ],
    },
    {
      id: "engineering",
      icon: <Code2Icon />,
      tools: [
        { ...messages.tools.seoScan, href: "/tools/seo-scan", icon: <SearchCheckIcon /> },
        { ...messages.tools.countdownTimerGenerator, href: "/tools/countdown-timer-generator", icon: <TimerIcon /> },
        { ...messages.tools.cookieBannerGenerator, href: "/tools/cookie-banner-generator", icon: <CookieIcon /> },
        { ...messages.tools.websiteCarbonCalculator, href: "/tools/website-carbon-calculator", icon: <LeafIcon /> },
        { ...messages.tools.systemInformation, href: "/tools/system-information", icon: <MonitorIcon /> },
        { ...messages.tools.unixTimestampConverter, href: "/tools/unix-timestamp-converter", icon: <ClockIcon /> },
        { ...messages.tools.tokenCostCalculator, href: "/tools/token-cost-calculator", icon: <CoinsIcon /> },
        { ...messages.tools.unitConverter, href: "/tools/unit-converter", icon: <BlendIcon /> },
        { ...messages.tools.percentageCalculator, href: "/tools/percentage-calculator", icon: <BarChart3Icon /> },
        { ...messages.tools.jsonToolkit, href: "/tools/json-toolkit", icon: <BracesIcon /> },
        { ...messages.tools.passwordGenerator, href: "/tools/password-generator", icon: <KeyRoundIcon /> },
      ],
    },
    {
      id: "business",
      icon: <ShoppingBagIcon />,
      tools: [
        { ...messages.tools.landedCostCalculator, href: "/tools/landed-cost-calculator", icon: <ShoppingBagIcon /> },
        { ...messages.tools.qrCodeGenerator, href: "/tools/qr-code-generator", icon: <QrCodeIcon /> },
        { ...messages.tools.aiRoiCalculator, href: "/tools/ai-roi-calculator", icon: <WalletIcon /> },
      ],
    },
    {
      id: "workplace",
      icon: <BriefcaseBusinessIcon />,
      tools: [
        { ...messages.tools.resumeAtsChecker, href: "/tools/resume-ats-checker", icon: <PenLineIcon /> },
        { ...messages.tools.imageToText, href: "/tools/image-to-text", icon: <BriefcaseBusinessIcon /> },
        { ...messages.tools.pomodoroTimer, href: "/tools/pomodoro-timer", icon: <ClockIcon /> },
      ],
    },
    {
      id: "life",
      icon: <MapPinnedIcon />,
      tools: [
        { ...messages.tools.travelFootprint, href: "/tools/travel-footprint", icon: <MapPinnedIcon /> },
      ],
    },
    {
      id: "games",
      icon: <Gamepad2Icon />,
      tools: [
        { ...messages.tools.snakeGame, href: "/tools/snake-game", icon: <JoystickIcon /> },
        { ...messages.tools.tetrisGame, href: "/tools/tetris-game", icon: <BlocksIcon /> },
      ],
    },
  ];
}
