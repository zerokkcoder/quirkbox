import type { ReactNode } from "react";
import {
  BarChart3Icon,
  BlendIcon,
  BracesIcon,
  BriefcaseBusinessIcon,
  ClockIcon,
  CoinsIcon,
  Code2Icon,
  DicesIcon,
  ExpandIcon,
  GraduationCapIcon,
  Grid2x2Icon,
  HeartPulseIcon,
  ImageIcon,
  KeyRoundIcon,
  MapPinnedIcon,
  MegaphoneIcon,
  PaletteIcon,
  PenLineIcon,
  QrCodeIcon,
  ShoppingBagIcon,
  SmileIcon,
  WalletIcon,
} from "lucide-react";
import type { Messages } from "@/lib/i18n";

export type CatalogTool = {
  title: string;
  href: string;
  icon: ReactNode;
};

export type CatalogCategory = {
  id: keyof Messages["tools"]["categories"];
  icon: ReactNode;
  tools: CatalogTool[];
};

export type CatalogGroup = {
  id: keyof Messages["tools"]["groups"];
  icon: ReactNode;
  categories: CatalogCategory[];
};

export function toolGroups(messages: Messages): CatalogGroup[] {
  const all = toolCategories(messages);
  const byId = new Map(all.map((category) => [category.id, category]));
  const pick = (...ids: CatalogCategory["id"][]) =>
    ids.flatMap((id) => {
      const category = byId.get(id);
      return category ? [category] : [];
    });

  return [
    {
      id: "creative",
      icon: <PaletteIcon />,
      categories: pick("design", "content", "color-tools", "image-tools", "char-art"),
    },
    {
      id: "engineering",
      icon: <Code2Icon />,
      categories: pick("development", "data", "data-format", "api-debug", "web-security"),
    },
    {
      id: "business",
      icon: <ShoppingBagIcon />,
      categories: pick("ecommerce", "marketing", "finance", "market-research", "business-analysis"),
    },
    {
      id: "workplace",
      icon: <BriefcaseBusinessIcon />,
      categories: pick("office", "hr", "doc-processing", "meeting-collab", "efficiency"),
    },
    {
      id: "life",
      icon: <MapPinnedIcon />,
      categories: pick("travel", "education", "healthcare", "trip-planning", "personal-finance"),
    },
  ];
}

export function toolCategories(messages: Messages): CatalogCategory[] {
  return [
    // 视觉创意
    {
      id: "design",
      icon: <PaletteIcon />,
      tools: [
        {
          title: messages.tools.pixelAvatar.title,
          href: "/tools/pixel-avatar",
          icon: <Grid2x2Icon />,
        },
      ],
    },
    {
      id: "content",
      icon: <PenLineIcon />,
      tools: [
        {
          title: messages.tools.randomName.title,
          href: "/tools/random-name",
          icon: <DicesIcon />,
        },
      ],
    },
    { id: "color-tools", icon: <PaletteIcon />, tools: [
      {
        title: messages.tools.paletteStudio.title,
        href: "/tools/color-palette-generator",
        icon: <PaletteIcon />,
      },
      {
        title: messages.tools.gradientWallpaper.title,
        href: "/tools/gradient-wallpaper-generator",
        icon: <BlendIcon />,
      },
    ] },
    { id: "image-tools", icon: <ImageIcon />, tools: [
      {
        title: messages.tools.emojiWallpaper.title,
        href: "/tools/emoji-wallpaper",
        icon: <SmileIcon />,
      },
      {
        title: messages.tools.imageStudio.title,
        href: "/tools/image-converter",
        icon: <ImageIcon />,
      },
      {
        title: messages.tools.upscaler.title,
        href: "/tools/image-upscaler",
        icon: <ExpandIcon />,
      },
    ] },
    { id: "char-art", icon: <BracesIcon />, tools: [
      {
        title: messages.tools.asciiArt.title,
        href: "/tools/ascii-art-generator",
        icon: <BracesIcon />,
      },
    ] },

    // 技术工程
    {
      id: "development",
      icon: <Code2Icon />,
      tools: [
        {
          title: messages.tools.unixTimestampConverter.title,
          href: "/tools/unix-timestamp-converter",
          icon: <ClockIcon />,
        },
      ],
    },
    {
      id: "data",
      icon: <BarChart3Icon />,
      tools: [
        {
          title: messages.tools.tokenCostCalculator.title,
          href: "/tools/token-cost-calculator",
          icon: <CoinsIcon />,
        },
        {
          title: messages.tools.unitConverter.title,
          href: "/tools/unit-converter",
          icon: <BlendIcon />,
        },
        {
          title: messages.tools.percentageCalculator.title,
          href: "/tools/percentage-calculator",
          icon: <BarChart3Icon />,
        },
      ],
    },
    { id: "data-format", icon: <BracesIcon />, tools: [
      {
        title: messages.tools.jsonToolkit.title,
        href: "/tools/json-toolkit",
        icon: <BracesIcon />,
      },
    ] },
    { id: "api-debug", icon: <Code2Icon />, tools: [] },
    { id: "web-security", icon: <KeyRoundIcon />, tools: [
      {
        title: messages.tools.passwordGenerator.title,
        href: "/tools/password-generator",
        icon: <KeyRoundIcon />,
      },
    ] },

    // 商业经营
    {
      id: "ecommerce",
      icon: <ShoppingBagIcon />,
      tools: [
        {
          title: messages.tools.landedCostCalculator.title,
          href: "/tools/landed-cost-calculator",
          icon: <ShoppingBagIcon />,
        },
      ],
    },
    {
      id: "marketing",
      icon: <MegaphoneIcon />,
      tools: [
        {
          title: messages.tools.qrCodeGenerator.title,
          href: "/tools/qr-code-generator",
          icon: <QrCodeIcon />,
        },
      ],
    },
    {
      id: "finance",
      icon: <WalletIcon />,
      tools: [
        {
          title: messages.tools.aiRoiCalculator.title,
          href: "/tools/ai-roi-calculator",
          icon: <WalletIcon />,
        },
      ],
    },
    { id: "market-research", icon: <MegaphoneIcon />, tools: [] },
    { id: "business-analysis", icon: <BarChart3Icon />, tools: [] },

    // 职场办公
    { id: "office", icon: <BriefcaseBusinessIcon />, tools: [] },
    {
      id: "hr",
      icon: <PenLineIcon />,
      tools: [
        {
          title: messages.tools.resumeAtsChecker.title,
          href: "/tools/resume-ats-checker",
          icon: <PenLineIcon />,
        },
      ],
    },
    { id: "doc-processing", icon: <BriefcaseBusinessIcon />, tools: [
      {
        title: messages.tools.imageToText.title,
        href: "/tools/image-to-text",
        icon: <BriefcaseBusinessIcon />,
      },
    ] },
    { id: "meeting-collab", icon: <PenLineIcon />, tools: [] },
    { id: "efficiency", icon: <ClockIcon />, tools: [] },

    // 生活服务
    {
      id: "travel",
      icon: <MapPinnedIcon />,
      tools: [
        {
          title: messages.tools.travelFootprint.title,
          href: "/tools/travel-footprint",
          icon: <MapPinnedIcon />,
        },
      ],
    },
    { id: "education", icon: <GraduationCapIcon />, tools: [] },
    { id: "healthcare", icon: <HeartPulseIcon />, tools: [] },
    { id: "trip-planning", icon: <MapPinnedIcon />, tools: [] },
    { id: "personal-finance", icon: <WalletIcon />, tools: [] },
  ];
}
