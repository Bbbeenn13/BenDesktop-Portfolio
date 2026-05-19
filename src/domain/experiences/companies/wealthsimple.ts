import wealthsimpleLogo from "@/assets/static/brand-covers/wealthsimple-logo.webp";
import appRedesign from "@/assets/static/case-studies/wealthsimple/app-redesign.webp";
import barCharts from "@/assets/static/case-studies/wealthsimple/bar-charts.webp";
import darkMode from "@/assets/static/case-studies/wealthsimple/dark-mode.webp";
import dataViz from "@/assets/static/case-studies/wealthsimple/data-viz.webp";
import homeGradients from "@/assets/static/case-studies/wealthsimple/home-gradients.webp";
import nativeSheet from "@/assets/static/case-studies/wealthsimple/native-sheet.webp";
import newProfileLayout from "@/assets/static/case-studies/wealthsimple/new-profile-layout.webp";
import snackbar from "@/assets/static/case-studies/wealthsimple/snackbar.webp";
import stackedBarCharts from "@/assets/static/case-studies/wealthsimple/stacked-bar-charts.webp";
import swipeable from "@/assets/static/case-studies/wealthsimple/swipeable.webp";
import ticker from "@/assets/static/case-studies/wealthsimple/ticker.webp";
import webChart from "@/assets/static/case-studies/wealthsimple/web-chart.webp";
import widget from "@/assets/static/case-studies/wealthsimple/widget.webp";
import wsSans from "@/assets/static/case-studies/wealthsimple/ws-sans.webp";
import type { CanvasProjectStackItem } from "@/canvas/types/canvas";

const POSITION = { x: 1495, y: 1575 };

export const wealthsimpleStack: CanvasProjectStackItem = {
  id: "wealthsimple-stack",
  kind: "projectstack",
  position: POSITION,
  zIndex: 2,
  cover: {
    id: "wealthsimple-cover",
    kind: "cover",
    size: { width: 240, height: 340 },
    content: {
      company: "Wealthsimple",
      title: "Design Engineer, Design System",
      image: wealthsimpleLogo,
    },
  },
  stack: [
    {
      id: "wealthsimple-app-redesign",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "App redesign",
        image: appRedesign,
      },
    },
    {
      id: "wealthsimple-stacked-bar-charts",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Stacked bar charts",
        image: barCharts,
      },
    },
    {
      id: "wealthsimple-bar-charts",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Bar charts",
        image: stackedBarCharts,
      },
    },
    {
      id: "wealthsimple-ws-sans",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Wealthsimple Sans rollout",
        image: wsSans,
      },
    },
    {
      id: "wealthsimple-native-sheets",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Native sheets",
        image: nativeSheet,
      },
    },
    {
      id: "wealthsimple-ticker",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Web rolling ticker",
        image: ticker,
      },
    },
    {
      id: "wealthsimple-data-viz",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Data viz colors",
        image: dataViz,
      },
    },
    {
      id: "wealthsimple-widget",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Redesigned securities widget",
        image: widget,
      },
    },
    {
      id: "wealthsimple-web-chart",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Web chart segments + animations",
        image: webChart,
      },
    },
    {
      id: "wealthsimple-home-gradients",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Home gradients",
        image: homeGradients,
      },
    },
    {
      id: "wealthsimple-new-profile-layout",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "New profile layout",
        image: newProfileLayout,
      },
    },
    {
      id: "wealthsimple-web-dark-mode",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Web dark mode",
        image: darkMode,
      },
    },
    {
      id: "wealthsimple-swipeable",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Swipeable components",
        image: swipeable,
      },
    },
    {
      id: "wealthsimple-web-snackbar",
      kind: "project",
      size: { width: 350 },
      content: {
        title: "Web snackbar",
        image: snackbar,
      },
    },
  ],
};
