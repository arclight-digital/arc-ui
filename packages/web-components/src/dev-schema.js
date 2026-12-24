// Generated from custom-elements.json by scripts/generate-dev-schema.js — do not edit
export default {
 "arc-accordion-item": {
  "attrs": [
   "question",
   "open",
   "disabled"
  ],
  "slug": "accordion"
 },
 "arc-accordion": {
  "attrs": [
   "multiple"
  ],
  "slug": "accordion"
 },
 "arc-aspect-ratio": {
  "attrs": [
   "ratio"
  ],
  "slug": "aspect-ratio"
 },
 "arc-avatar-group": {
  "attrs": [
   "max",
   "overlap",
   "label"
  ],
  "enums": {
   "overlap": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "overlap": "md"
  },
  "slug": "avatar-group"
 },
 "arc-avatar": {
  "attrs": [
   "src",
   "name",
   "size",
   "shape",
   "status"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "shape": [
    "circle",
    "square",
    "rounded"
   ],
   "status": [
    "",
    "online",
    "offline",
    "busy",
    "away"
   ]
  },
  "fallbacks": {
   "size": "md",
   "shape": "circle",
   "status": ""
  },
  "slug": "avatar"
 },
 "arc-card": {
  "attrs": [
   "href",
   "padding",
   "interactive"
  ],
  "enums": {
   "padding": [
    "none",
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "padding": "md"
  },
  "slug": "card"
 },
 "arc-carousel": {
  "attrs": [
   "auto-play",
   "interval",
   "loop",
   "show-dots",
   "show-arrows",
   "label",
   "no-loop",
   "no-dots",
   "no-arrows"
  ],
  "slug": "carousel"
 },
 "arc-collapsible": {
  "attrs": [
   "open",
   "heading",
   "disabled",
   "variant"
  ],
  "enums": {
   "variant": [
    "default",
    "ghost"
   ]
  },
  "fallbacks": {
   "variant": "default"
  },
  "slug": "collapsible"
 },
 "arc-color-swatch": {
  "attrs": [
   "color",
   "label",
   "size"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "color-swatch"
 },
 "arc-cta-banner": {
  "attrs": [
   "eyebrow",
   "headline",
   "nogradient"
  ],
  "slug": "cta-banner"
 },
 "arc-divider": {
  "attrs": [
   "variant",
   "align",
   "vertical",
   "label"
  ],
  "enums": {
   "variant": [
    "subtle",
    "glow",
    "line-white",
    "line-primary",
    "line-gradient",
    "dashed",
    "dotted",
    "fade",
    "line"
   ],
   "align": [
    "",
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "variant": "subtle",
   "align": ""
  },
  "slug": "divider"
 },
 "arc-empty-state": {
  "attrs": [
   "heading",
   "description",
   "announce"
  ],
  "slug": "empty-state"
 },
 "arc-feature-card": {
  "attrs": [
   "icon",
   "heading",
   "description",
   "href",
   "action"
  ],
  "slug": "feature-card"
 },
 "arc-hotspot": {
  "attrs": [
   "x",
   "y",
   "label",
   "open"
  ],
  "slug": "image-hotspots"
 },
 "arc-icon-library": {
  "attrs": [
   "name"
  ],
  "slug": "icon"
 },
 "arc-icon": {
  "attrs": [
   "name",
   "size",
   "label"
  ],
  "slug": "icon"
 },
 "arc-image-compare": {
  "attrs": [
   "position",
   "orientation",
   "before-label",
   "after-label",
   "label"
  ],
  "enums": {
   "orientation": [
    "horizontal",
    "vertical"
   ]
  },
  "fallbacks": {
   "orientation": "horizontal"
  },
  "slug": "image-compare"
 },
 "arc-image-hotspots": {
  "attrs": [],
  "slug": "image-hotspots"
 },
 "arc-image": {
  "attrs": [
   "src",
   "alt",
   "aspect",
   "fit",
   "loading",
   "fallback"
  ],
  "enums": {
   "aspect": [
    "",
    "1/1",
    "4/3",
    "16/9",
    "21/9",
    "3/4",
    "9/16"
   ],
   "fit": [
    "cover",
    "contain",
    "fill",
    "none",
    "scale-down"
   ],
   "loading": [
    "lazy",
    "eager"
   ]
  },
  "fallbacks": {
   "aspect": "",
   "fit": "cover",
   "loading": "lazy"
  },
  "slug": "image"
 },
 "arc-infinite-scroll": {
  "attrs": [
   "threshold",
   "loading",
   "finished",
   "disabled"
  ],
  "slug": "infinite-scroll"
 },
 "arc-lightbox": {
  "attrs": [
   "images",
   "index",
   "open",
   "gallery",
   "thumbnails"
  ],
  "slug": "lightbox"
 },
 "arc-marquee": {
  "attrs": [
   "speed",
   "direction",
   "pause-on-hover",
   "gap",
   "no-pause-on-hover"
  ],
  "enums": {
   "direction": [
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "direction": "left"
  },
  "slug": "marquee"
 },
 "arc-qr-code": {
  "attrs": [
   "value",
   "size",
   "level",
   "label",
   "quiet-zone",
   "contrast"
  ],
  "enums": {
   "level": [
    "L",
    "M",
    "Q",
    "H"
   ]
  },
  "fallbacks": {
   "level": "M"
  },
  "slug": "qr-code"
 },
 "arc-scroll-area": {
  "attrs": [
   "max-height",
   "orientation",
   "label"
  ],
  "enums": {
   "orientation": [
    "vertical",
    "horizontal",
    "both"
   ]
  },
  "fallbacks": {
   "orientation": "vertical"
  },
  "slug": "scroll-area"
 },
 "arc-scroll-indicator": {
  "attrs": [
   "target",
   "position",
   "size",
   "color"
  ],
  "enums": {
   "position": [
    "top",
    "bottom"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "color": [
    "accent",
    "gradient"
   ]
  },
  "fallbacks": {
   "position": "top",
   "size": "sm",
   "color": "accent"
  },
  "slug": "scroll-indicator"
 },
 "arc-skeleton": {
  "attrs": [
   "variant",
   "width",
   "height",
   "count",
   "announce"
  ],
  "enums": {
   "variant": [
    "text",
    "circle",
    "rect"
   ]
  },
  "fallbacks": {
   "variant": "text"
  },
  "slug": "skeleton"
 },
 "arc-spinner": {
  "attrs": [
   "size",
   "variant"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "variant": [
    "primary",
    "secondary",
    "white"
   ]
  },
  "fallbacks": {
   "size": "md",
   "variant": "primary"
  },
  "slug": "spinner"
 },
 "arc-stack": {
  "attrs": [
   "direction",
   "gap",
   "align",
   "justify",
   "wrap"
  ],
  "enums": {
   "direction": [
    "vertical",
    "horizontal"
   ],
   "gap": [
    "xs",
    "sm",
    "md",
    "lg",
    "xl",
    "2xl"
   ],
   "align": [
    "start",
    "center",
    "end",
    "stretch"
   ],
   "justify": [
    "start",
    "center",
    "end",
    "between",
    "around"
   ]
  },
  "fallbacks": {
   "direction": "vertical",
   "gap": "md",
   "align": "stretch",
   "justify": "start"
  },
  "slug": "stack"
 },
 "arc-video": {
  "attrs": [
   "src",
   "poster",
   "label",
   "autoplay",
   "loop",
   "muted",
   "controls",
   "preload",
   "tracks",
   "no-controls"
  ],
  "enums": {
   "preload": [
    "none",
    "metadata",
    "auto"
   ]
  },
  "fallbacks": {
   "preload": "metadata"
  },
  "slug": "video"
 },
 "arc-virtual-list": {
  "attrs": [
   "items",
   "item-height",
   "overscan"
  ],
  "slug": "virtual-list"
 },
 "arc-activity-heatmap": {
  "attrs": [
   "data",
   "end-date",
   "weeks",
   "week-start",
   "max",
   "legend",
   "no-legend"
  ],
  "enums": {
   "week-start": [
    "sunday",
    "monday"
   ]
  },
  "fallbacks": {
   "week-start": "sunday"
  },
  "slug": "activity-heatmap"
 },
 "arc-animated-number": {
  "attrs": [
   "value",
   "duration",
   "format",
   "prefix",
   "suffix",
   "decimals",
   "locale"
  ],
  "enums": {
   "format": [
    "number",
    "currency",
    "percent"
   ]
  },
  "fallbacks": {
   "format": "number"
  },
  "slug": "animated-number"
 },
 "arc-badge": {
  "attrs": [
   "variant",
   "size",
   "color"
  ],
  "enums": {
   "variant": [
    "default",
    "primary",
    "secondary",
    "success",
    "warning",
    "error",
    "info"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "variant": "default",
   "size": "md"
  },
  "slug": "badge"
 },
 "arc-bar-list": {
  "attrs": [
   "items",
   "max",
   "limit",
   "unsorted",
   "unit",
   "label",
   "reference",
   "reference-label",
   "reference-display"
  ],
  "slug": "bar-list"
 },
 "arc-chart": {
  "attrs": [
   "type",
   "series",
   "labels",
   "stacked",
   "hide-legend",
   "hide-axis",
   "height",
   "value-format",
   "currency"
  ],
  "enums": {
   "type": [
    "line",
    "area",
    "bar",
    "donut"
   ],
   "value-format": [
    "number",
    "percent",
    "currency"
   ]
  },
  "fallbacks": {
   "type": "line",
   "value-format": "number"
  },
  "slug": "chart"
 },
 "arc-clock": {
  "attrs": [
   "variant",
   "timezone",
   "label",
   "show-seconds",
   "hour12",
   "show-timezone"
  ],
  "enums": {
   "variant": [
    "digital",
    "analog"
   ]
  },
  "fallbacks": {
   "variant": "digital"
  },
  "slug": "clock"
 },
 "arc-comparison-column": {
  "attrs": [
   "heading",
   "highlight",
   "values"
  ],
  "slug": "comparison"
 },
 "arc-comparison": {
  "attrs": [
   "features",
   "label"
  ],
  "slug": "comparison"
 },
 "arc-countdown-timer": {
  "attrs": [
   "target",
   "label",
   "expired",
   "hide-zero-segments"
  ],
  "slug": "countdown-timer"
 },
 "arc-data-grid": {
  "attrs": [
   "columns",
   "rows",
   "sort",
   "manual-sort",
   "selectable",
   "virtual",
   "row-height",
   "overscan",
   "density",
   "striped",
   "label",
   "no-striped"
  ],
  "enums": {
   "density": [
    "default",
    "compact"
   ]
  },
  "fallbacks": {
   "density": "default"
  },
  "slug": "data-grid"
 },
 "arc-description-item": {
  "attrs": [
   "term"
  ],
  "slug": "description-list"
 },
 "arc-description-list": {
  "attrs": [
   "columns",
   "layout",
   "dividers",
   "no-dividers"
  ],
  "enums": {
   "layout": [
    "stacked",
    "horizontal"
   ]
  },
  "fallbacks": {
   "layout": "stacked"
  },
  "slug": "description-list"
 },
 "arc-diff": {
  "attrs": [
   "original",
   "revised",
   "mode"
  ],
  "enums": {
   "mode": [
    "inline",
    "side-by-side"
   ]
  },
  "fallbacks": {
   "mode": "inline"
  },
  "slug": "diff"
 },
 "arc-gauge": {
  "attrs": [
   "value",
   "min",
   "max",
   "low",
   "high",
   "optimum",
   "label",
   "unit",
   "variant",
   "show-value",
   "mode",
   "center",
   "no-value"
  ],
  "enums": {
   "variant": [
    "full",
    "half"
   ],
   "mode": [
    "zones",
    "plain",
    "diverging"
   ]
  },
  "fallbacks": {
   "variant": "full",
   "mode": "zones"
  },
  "slug": "gauge"
 },
 "arc-json-tree": {
  "attrs": [
   "json",
   "expanded",
   "keys-quoted",
   "label"
  ],
  "slug": "json-tree"
 },
 "arc-kanban": {
  "attrs": [
   "columns",
   "disabled"
  ],
  "slug": "kanban"
 },
 "arc-level-meter": {
  "attrs": [
   "value",
   "min",
   "max",
   "peak",
   "orientation",
   "segments",
   "warn",
   "clip",
   "label"
  ],
  "enums": {
   "orientation": [
    "vertical",
    "horizontal"
   ]
  },
  "fallbacks": {
   "orientation": "vertical"
  },
  "slug": "level-meter"
 },
 "arc-list-item": {
  "attrs": [
   "value",
   "selected",
   "disabled",
   "href"
  ],
  "slug": "list"
 },
 "arc-list": {
  "attrs": [
   "variant",
   "size",
   "selectable",
   "multiple",
   "value",
   "label"
  ],
  "enums": {
   "variant": [
    "default",
    "bordered",
    "separated"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "variant": "default",
   "size": "md"
  },
  "slug": "list"
 },
 "arc-meter": {
  "attrs": [
   "value",
   "min",
   "max",
   "low",
   "high",
   "optimum",
   "label",
   "mode",
   "center"
  ],
  "enums": {
   "mode": [
    "zones",
    "plain",
    "diverging"
   ]
  },
  "fallbacks": {
   "mode": "zones"
  },
  "slug": "meter"
 },
 "arc-sparkline": {
  "attrs": [
   "data",
   "type",
   "color",
   "width",
   "height",
   "fill",
   "label"
  ],
  "enums": {
   "type": [
    "line",
    "bar"
   ]
  },
  "fallbacks": {
   "type": "line"
  },
  "slug": "sparkline"
 },
 "arc-stat": {
  "attrs": [
   "value",
   "label",
   "trend",
   "change",
   "size",
   "plain"
  ],
  "enums": {
   "trend": [
    "",
    "up",
    "down",
    "neutral"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "trend": "",
   "size": "md"
  },
  "slug": "stat"
 },
 "arc-step": {
  "attrs": [
   "label"
  ],
  "slug": "stepper"
 },
 "arc-stepper": {
  "attrs": [
   "active",
   "label"
  ],
  "slug": "stepper"
 },
 "arc-tag": {
  "attrs": [
   "variant",
   "size",
   "removable",
   "disabled",
   "color"
  ],
  "enums": {
   "variant": [
    "default",
    "primary",
    "secondary",
    "success",
    "warning",
    "error",
    "info"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "variant": "default",
   "size": "md"
  },
  "slug": "tag"
 },
 "arc-timeline-item": {
  "attrs": [
   "heading",
   "date"
  ],
  "slug": "timeline"
 },
 "arc-timeline": {
  "attrs": [
   "heading-level",
   "label"
  ],
  "slug": "timeline"
 },
 "arc-uptime": {
  "attrs": [
   "data",
   "start-label",
   "end-label",
   "summary",
   "no-summary"
  ],
  "slug": "uptime"
 },
 "arc-value-card": {
  "attrs": [
   "icon",
   "heading",
   "description",
   "heading-level"
  ],
  "slug": "value-card"
 },
 "arc-waveform": {
  "attrs": [
   "peaks",
   "position",
   "duration",
   "interactive",
   "variant",
   "label",
   "steps",
   "value-text"
  ],
  "enums": {
   "variant": [
    "bars",
    "mirror"
   ]
  },
  "fallbacks": {
   "variant": "bars"
  },
  "slug": "waveform"
 },
 "arc-alert": {
  "attrs": [
   "variant",
   "live",
   "density",
   "dismissible",
   "heading"
  ],
  "enums": {
   "variant": [
    "info",
    "tip",
    "success",
    "warning",
    "error"
   ],
   "live": [
    "auto",
    "off",
    "polite",
    "assertive"
   ],
   "density": [
    "default",
    "compact"
   ]
  },
  "fallbacks": {
   "variant": "info",
   "live": "auto",
   "density": "default"
  },
  "slug": "alert"
 },
 "arc-announcement": {
  "attrs": [
   "politeness",
   "message"
  ],
  "enums": {
   "politeness": [
    "polite",
    "assertive"
   ]
  },
  "fallbacks": {
   "politeness": "polite"
  },
  "slug": "announcement"
 },
 "arc-banner": {
  "attrs": [
   "variant",
   "live",
   "dismissible",
   "sticky"
  ],
  "enums": {
   "variant": [
    "info",
    "success",
    "warning",
    "error"
   ],
   "live": [
    "auto",
    "off",
    "polite",
    "assertive"
   ]
  },
  "fallbacks": {
   "variant": "info",
   "live": "auto"
  },
  "slug": "banner"
 },
 "arc-command-group": {
  "attrs": [
   "heading"
  ],
  "slug": "command-palette"
 },
 "arc-command-item": {
  "attrs": [
   "label",
   "shortcut",
   "icon",
   "keywords",
   "description",
   "value"
  ],
  "slug": "command-palette"
 },
 "arc-command-palette": {
  "attrs": [
   "open",
   "placeholder",
   "max-results"
  ],
  "slug": "command-palette"
 },
 "arc-confirm": {
  "attrs": [
   "open",
   "heading",
   "message",
   "confirm-label",
   "cancel-label",
   "variant"
  ],
  "enums": {
   "variant": [
    "default",
    "error"
   ]
  },
  "fallbacks": {
   "variant": "default"
  },
  "slug": "confirm"
 },
 "arc-connection-status": {
  "attrs": [],
  "slug": "connection-status"
 },
 "arc-context-menu": {
  "attrs": [
   "open"
  ],
  "slug": "context-menu"
 },
 "arc-conversation": {
  "attrs": [
   "auto-scroll",
   "label",
   "no-auto-scroll"
  ],
  "slug": "conversation"
 },
 "arc-dialog": {
  "attrs": [
   "open",
   "heading",
   "size",
   "fullscreen",
   "dismissible",
   "no-dismissible"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "dialog"
 },
 "arc-dropdown-menu": {
  "attrs": [
   "open"
  ],
  "slug": "dropdown-menu"
 },
 "arc-hover-card": {
  "attrs": [
   "position",
   "label",
   "open-delay",
   "close-delay"
  ],
  "enums": {
   "position": [
    "bottom",
    "top",
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "position": "bottom"
  },
  "slug": "hover-card"
 },
 "arc-loading-overlay": {
  "attrs": [
   "active",
   "message",
   "global"
  ],
  "slug": "loading-overlay"
 },
 "arc-message": {
  "attrs": [
   "speaker",
   "author",
   "timestamp",
   "pending",
   "markdown"
  ],
  "enums": {
   "speaker": [
    "user",
    "assistant",
    "system"
   ]
  },
  "fallbacks": {
   "speaker": "user"
  },
  "slug": "conversation"
 },
 "arc-notification-panel": {
  "attrs": [
   "open",
   "position",
   "max-height",
   "label"
  ],
  "enums": {
   "position": [
    "top-right",
    "top-left"
   ]
  },
  "fallbacks": {
   "position": "top-right"
  },
  "slug": "notification-panel"
 },
 "arc-popover": {
  "attrs": [
   "open",
   "position",
   "label",
   "trigger"
  ],
  "enums": {
   "position": [
    "top",
    "bottom",
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "position": "bottom"
  },
  "slug": "popover"
 },
 "arc-progress": {
  "attrs": [
   "value",
   "variant",
   "size",
   "indeterminate",
   "show-value",
   "label"
  ],
  "enums": {
   "variant": [
    "bar",
    "spinner"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "variant": "bar",
   "size": "md"
  },
  "slug": "progress"
 },
 "arc-sheet": {
  "attrs": [
   "open",
   "side",
   "heading",
   "modal",
   "snap-points",
   "snap",
   "persistent",
   "no-modal"
  ],
  "enums": {
   "side": [
    "bottom",
    "right"
   ]
  },
  "fallbacks": {
   "side": "bottom"
  },
  "slug": "sheet"
 },
 "arc-toast": {
  "attrs": [
   "position",
   "duration",
   "max-visible",
   "dedupe",
   "queue-limit",
   "no-dedupe"
  ],
  "enums": {
   "position": [
    "top-right",
    "top-left",
    "top-center",
    "bottom-right",
    "bottom-left",
    "bottom-center"
   ]
  },
  "fallbacks": {
   "position": "top-right"
  },
  "slug": "toast"
 },
 "arc-tooltip": {
  "attrs": [
   "content",
   "position",
   "delay"
  ],
  "enums": {
   "position": [
    "top",
    "bottom",
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "position": "top"
  },
  "slug": "tooltip"
 },
 "arc-button-group": {
  "attrs": [
   "orientation",
   "size",
   "variant"
  ],
  "enums": {
   "orientation": [
    "horizontal",
    "vertical"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "orientation": "horizontal",
   "size": "md"
  },
  "slug": "button-group"
 },
 "arc-button": {
  "attrs": [
   "variant",
   "size",
   "href",
   "disabled",
   "loading",
   "type"
  ],
  "enums": {
   "variant": [
    "primary",
    "secondary",
    "ghost"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "type": [
    "button",
    "submit",
    "reset"
   ]
  },
  "fallbacks": {
   "variant": "primary",
   "size": "md",
   "type": "button"
  },
  "slug": "button"
 },
 "arc-calendar": {
  "attrs": [
   "locale",
   "first-day-of-week",
   "value",
   "min",
   "max",
   "month",
   "year"
  ],
  "slug": "calendar"
 },
 "arc-checkbox": {
  "attrs": [
   "checked",
   "indeterminate",
   "disabled",
   "size",
   "label",
   "name",
   "value",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "checkbox"
 },
 "arc-chip": {
  "attrs": [
   "selected",
   "disabled",
   "value",
   "size"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "chip"
 },
 "arc-color-picker": {
  "attrs": [
   "size",
   "value",
   "name",
   "presets",
   "disabled",
   "label",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "color-picker"
 },
 "arc-combobox": {
  "attrs": [
   "size",
   "value",
   "placeholder",
   "label",
   "name",
   "disabled",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "combobox"
 },
 "arc-copy-button": {
  "attrs": [
   "value",
   "disabled",
   "icon-only",
   "label"
  ],
  "slug": "copy-button"
 },
 "arc-date-picker": {
  "attrs": [
   "size",
   "value",
   "name",
   "min",
   "max",
   "placeholder",
   "disabled",
   "label",
   "open",
   "locale",
   "first-day-of-week",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "date-picker"
 },
 "arc-date-range-picker": {
  "attrs": [
   "size",
   "locale",
   "first-day-of-week",
   "start",
   "end",
   "value",
   "name",
   "min",
   "max",
   "months",
   "presets",
   "placeholder",
   "disabled",
   "required",
   "label",
   "open",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "date-range-picker"
 },
 "arc-field-list": {
  "attrs": [
   "label",
   "add-label",
   "min",
   "max",
   "readonly"
  ],
  "slug": "field-list"
 },
 "arc-field-row": {
  "attrs": [
   "label"
  ],
  "slug": "field-list"
 },
 "arc-fieldset": {
  "attrs": [
   "legend",
   "description",
   "disabled",
   "error",
   "variant"
  ],
  "enums": {
   "variant": [
    "default",
    "card"
   ]
  },
  "fallbacks": {
   "variant": "default"
  },
  "slug": "fieldset"
 },
 "arc-file-upload": {
  "attrs": [
   "name",
   "accept",
   "multiple",
   "max-size",
   "disabled",
   "files",
   "required",
   "readonly"
  ],
  "slug": "file-upload"
 },
 "arc-form": {
  "attrs": [
   "action",
   "method",
   "novalidate",
   "loading",
   "disabled",
   "error-summary",
   "no-error-summary"
  ],
  "slug": "form"
 },
 "arc-hotkey": {
  "attrs": [
   "keys",
   "disabled",
   "global"
  ],
  "slug": "hotkey"
 },
 "arc-icon-button": {
  "attrs": [
   "name",
   "text",
   "variant",
   "size",
   "label",
   "href",
   "disabled",
   "type"
  ],
  "enums": {
   "variant": [
    "ghost",
    "secondary",
    "primary"
   ],
   "size": [
    "xs",
    "sm",
    "md",
    "lg"
   ],
   "type": [
    "button",
    "submit",
    "reset"
   ]
  },
  "fallbacks": {
   "variant": "ghost",
   "size": "md",
   "type": "button"
  },
  "slug": "icon-button"
 },
 "arc-image-cropper": {
  "attrs": [
   "src",
   "crossorigin",
   "height",
   "aspect",
   "zoom"
  ],
  "slug": "image-cropper"
 },
 "arc-inline-edit": {
  "attrs": [
   "value",
   "label",
   "name",
   "placeholder",
   "multiline",
   "disabled",
   "required",
   "readonly"
  ],
  "slug": "inline-edit"
 },
 "arc-input-group": {
  "attrs": [
   "size"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "input-group"
 },
 "arc-input": {
  "attrs": [
   "type",
   "name",
   "label",
   "placeholder",
   "value",
   "disabled",
   "required",
   "error",
   "size",
   "multiline",
   "rows",
   "readonly"
  ],
  "enums": {
   "type": [
    "text",
    "email",
    "tel",
    "url",
    "password"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "type": "text",
   "size": "md"
  },
  "slug": "input"
 },
 "arc-knob": {
  "attrs": [
   "size",
   "value",
   "min",
   "max",
   "step",
   "name",
   "disabled",
   "label",
   "detents",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "knob"
 },
 "arc-label": {
  "attrs": [
   "for",
   "required",
   "size",
   "disabled"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "label"
 },
 "arc-masked-input": {
  "attrs": [
   "mask",
   "value",
   "placeholder-char",
   "label",
   "name",
   "disabled",
   "required",
   "autocomplete",
   "error",
   "size",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "masked-input"
 },
 "arc-multi-select": {
  "attrs": [
   "size",
   "value",
   "placeholder",
   "label",
   "name",
   "disabled",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "multi-select"
 },
 "arc-number-input": {
  "attrs": [
   "size",
   "value",
   "min",
   "max",
   "step",
   "label",
   "name",
   "disabled",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "number-input"
 },
 "arc-password-input": {
  "attrs": [
   "name",
   "label",
   "placeholder",
   "value",
   "disabled",
   "required",
   "error",
   "size",
   "autocomplete",
   "show-strength",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "password-input"
 },
 "arc-pin-input": {
  "attrs": [
   "size",
   "length",
   "value",
   "name",
   "disabled",
   "mask",
   "type",
   "separator",
   "label",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "type": [
    "number",
    "alphanumeric",
    "text"
   ]
  },
  "fallbacks": {
   "size": "md",
   "type": "number"
  },
  "slug": "pin-input"
 },
 "arc-radio-group": {
  "attrs": [
   "value",
   "name",
   "disabled",
   "size",
   "orientation",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "orientation": [
    "vertical",
    "horizontal"
   ]
  },
  "fallbacks": {
   "size": "md",
   "orientation": "vertical"
  },
  "slug": "radio-group"
 },
 "arc-radio": {
  "attrs": [
   "value",
   "disabled"
  ],
  "slug": "radio-group"
 },
 "arc-range-slider": {
  "attrs": [
   "size",
   "min",
   "max",
   "step",
   "low",
   "high",
   "name",
   "disabled",
   "label",
   "show-values",
   "required",
   "readonly",
   "no-values"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "range-slider"
 },
 "arc-rating": {
  "attrs": [
   "size",
   "value",
   "max",
   "name",
   "label",
   "disabled",
   "readonly",
   "required"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "rating"
 },
 "arc-search": {
  "attrs": [
   "value",
   "placeholder",
   "label",
   "disabled",
   "loading",
   "open"
  ],
  "slug": "search"
 },
 "arc-segmented-control": {
  "attrs": [
   "value",
   "name",
   "disabled",
   "required",
   "readonly"
  ],
  "slug": "segmented-control"
 },
 "arc-select": {
  "attrs": [
   "value",
   "placeholder",
   "label",
   "name",
   "disabled",
   "size",
   "error",
   "open",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "select"
 },
 "arc-signature-pad": {
  "attrs": [
   "value",
   "name",
   "label",
   "disabled",
   "pen-color",
   "pen-width",
   "required",
   "readonly"
  ],
  "slug": "signature-pad"
 },
 "arc-slider": {
  "attrs": [
   "size",
   "value",
   "min",
   "max",
   "step",
   "name",
   "disabled",
   "label",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "slider"
 },
 "arc-sortable-list": {
  "attrs": [
   "disabled"
  ],
  "slug": "sortable-list"
 },
 "arc-suggestion": {
  "attrs": [
   "value"
  ],
  "slug": "search"
 },
 "arc-switch-group": {
  "attrs": [
   "label",
   "orientation",
   "size",
   "disabled"
  ],
  "enums": {
   "orientation": [
    "vertical",
    "horizontal"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "orientation": "vertical",
   "size": "md"
  },
  "slug": "switch-group"
 },
 "arc-tag-input": {
  "attrs": [
   "size",
   "value",
   "suggestions",
   "delimiter",
   "max-tags",
   "allow-custom",
   "label",
   "placeholder",
   "name",
   "disabled",
   "error",
   "required",
   "readonly",
   "no-custom"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "tag-input"
 },
 "arc-textarea": {
  "attrs": [
   "value",
   "name",
   "placeholder",
   "label",
   "rows",
   "maxlength",
   "disabled",
   "readonly",
   "resize",
   "size",
   "auto-resize",
   "error",
   "required"
  ],
  "enums": {
   "resize": [
    "none",
    "vertical",
    "horizontal",
    "both"
   ],
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "resize": "vertical",
   "size": "md"
  },
  "slug": "textarea"
 },
 "arc-theme-toggle": {
  "attrs": [
   "theme",
   "disabled",
   "icon-only",
   "size"
  ],
  "enums": {
   "theme": [
    "dark",
    "light",
    "auto"
   ],
   "size": [
    "xs",
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "theme": "auto",
   "size": "md"
  },
  "slug": "theme-toggle"
 },
 "arc-time-picker": {
  "attrs": [
   "size",
   "value",
   "name",
   "min",
   "max",
   "step",
   "format",
   "placeholder",
   "disabled",
   "label",
   "open",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ],
   "format": [
    "12h",
    "24h"
   ]
  },
  "fallbacks": {
   "size": "md",
   "format": "12h"
  },
  "slug": "time-picker"
 },
 "arc-toggle": {
  "attrs": [
   "checked",
   "disabled",
   "size",
   "label",
   "name",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "toggle"
 },
 "arc-transfer-list": {
  "attrs": [
   "size",
   "options",
   "value",
   "name",
   "disabled",
   "searchable",
   "source-label",
   "target-label",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "transfer-list"
 },
 "arc-tree-select": {
  "attrs": [
   "items",
   "value",
   "expanded-values",
   "placeholder",
   "label",
   "name",
   "disabled",
   "size",
   "error",
   "open",
   "required",
   "readonly"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "tree-select"
 },
 "arc-app-shell": {
  "attrs": [
   "sidebar-open",
   "embedded",
   "breakpoint"
  ],
  "slug": "app-shell"
 },
 "arc-aspect-grid": {
  "attrs": [
   "columns",
   "ratio",
   "gap"
  ],
  "enums": {
   "ratio": [
    "1/1",
    "16/9",
    "4/3"
   ],
   "gap": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "ratio": "1/1",
   "gap": "md"
  },
  "slug": "aspect-grid"
 },
 "arc-auth-shell": {
  "attrs": [
   "variant"
  ],
  "enums": {
   "variant": [
    "centered",
    "split"
   ]
  },
  "fallbacks": {
   "variant": "centered"
  },
  "slug": "auth-shell"
 },
 "arc-center": {
  "attrs": [
   "max-width",
   "intrinsic",
   "text"
  ],
  "slug": "center"
 },
 "arc-container": {
  "attrs": [
   "narrow",
   "size",
   "padding"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg",
    "xl",
    "full"
   ],
   "padding": [
    "none",
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md",
   "padding": "md"
  },
  "slug": "container"
 },
 "arc-dashboard-grid": {
  "attrs": [
   "columns",
   "gap",
   "min-column-width"
  ],
  "slug": "dashboard-grid"
 },
 "arc-float-bar": {
  "attrs": [
   "open",
   "position"
  ],
  "enums": {
   "position": [
    "bottom",
    "top"
   ]
  },
  "fallbacks": {
   "position": "bottom"
  },
  "slug": "float-bar"
 },
 "arc-inset": {
  "attrs": [
   "space",
   "bleed"
  ],
  "enums": {
   "space": [
    "xs",
    "sm",
    "md",
    "lg",
    "xl",
    "2xl"
   ]
  },
  "fallbacks": {
   "space": "md"
  },
  "slug": "inset"
 },
 "arc-masonry": {
  "attrs": [
   "columns",
   "gap"
  ],
  "enums": {
   "gap": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "gap": "md"
  },
  "slug": "masonry"
 },
 "arc-page-header": {
  "attrs": [
   "heading",
   "description",
   "border"
  ],
  "slug": "page-header"
 },
 "arc-page-layout": {
  "attrs": [
   "layout",
   "max-width",
   "gap"
  ],
  "enums": {
   "layout": [
    "sidebar-left",
    "sidebar-right",
    "centered",
    "wide"
   ]
  },
  "fallbacks": {
   "layout": "centered"
  },
  "slug": "page-layout"
 },
 "arc-resizable": {
  "attrs": [
   "direction",
   "handle",
   "min-size",
   "max-size",
   "size",
   "label"
  ],
  "enums": {
   "direction": [
    "horizontal",
    "vertical"
   ],
   "handle": [
    "end",
    "start"
   ]
  },
  "fallbacks": {
   "direction": "horizontal",
   "handle": "end"
  },
  "slug": "resizable"
 },
 "arc-responsive-switcher": {
  "attrs": [
   "threshold",
   "gap"
  ],
  "enums": {
   "gap": [
    "xs",
    "sm",
    "md",
    "lg",
    "xl"
   ]
  },
  "fallbacks": {
   "gap": "md"
  },
  "slug": "responsive-switcher"
 },
 "arc-section": {
  "attrs": [
   "label"
  ],
  "slug": "section"
 },
 "arc-settings-layout": {
  "attrs": [
   "nav-position",
   "sections"
  ],
  "enums": {
   "nav-position": [
    "left",
    "top"
   ]
  },
  "fallbacks": {
   "nav-position": "left"
  },
  "slug": "settings-layout"
 },
 "arc-settings-nav-item": {
  "attrs": [
   "href",
   "active",
   "disabled"
  ],
  "slug": "settings-layout"
 },
 "arc-split-pane": {
  "attrs": [
   "orientation",
   "ratio",
   "min-ratio",
   "max-ratio",
   "label"
  ],
  "enums": {
   "orientation": [
    "horizontal",
    "vertical"
   ]
  },
  "fallbacks": {
   "orientation": "horizontal"
  },
  "slug": "split-pane"
 },
 "arc-status-bar": {
  "attrs": [
   "position",
   "label"
  ],
  "enums": {
   "position": [
    "static",
    "fixed"
   ]
  },
  "fallbacks": {
   "position": "static"
  },
  "slug": "status-bar"
 },
 "arc-sticky": {
  "attrs": [
   "offset",
   "stuck"
  ],
  "slug": "sticky"
 },
 "arc-toolbar": {
  "attrs": [
   "sticky",
   "size",
   "border",
   "overflow",
   "label",
   "no-border"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "toolbar"
 },
 "arc-anchor-nav": {
  "attrs": [
   "orientation",
   "value",
   "items"
  ],
  "enums": {
   "orientation": [
    "vertical",
    "horizontal"
   ]
  },
  "fallbacks": {
   "orientation": "horizontal"
  },
  "slug": "anchor-nav"
 },
 "arc-bottom-nav": {
  "attrs": [
   "items",
   "value",
   "label"
  ],
  "slug": "bottom-nav"
 },
 "arc-breadcrumb-item": {
  "attrs": [
   "href"
  ],
  "slug": "breadcrumb"
 },
 "arc-breadcrumb-menu": {
  "attrs": [
   "items",
   "label"
  ],
  "slug": "breadcrumb-menu"
 },
 "arc-breadcrumb": {
  "attrs": [
   "separator",
   "label"
  ],
  "slug": "breadcrumb"
 },
 "arc-command-bar": {
  "attrs": [
   "placeholder",
   "value",
   "icon",
   "label",
   "disabled"
  ],
  "slug": "command-bar"
 },
 "arc-drawer": {
  "attrs": [
   "open",
   "position",
   "heading",
   "modal",
   "no-modal"
  ],
  "enums": {
   "position": [
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "position": "left"
  },
  "slug": "drawer"
 },
 "arc-footer": {
  "attrs": [
   "density",
   "border",
   "contained",
   "align",
   "no-border"
  ],
  "enums": {
   "density": [
    "default",
    "compact"
   ],
   "align": [
    "left",
    "center"
   ]
  },
  "fallbacks": {
   "density": "default",
   "align": "left"
  },
  "slug": "footer"
 },
 "arc-link": {
  "attrs": [
   "href",
   "variant",
   "underline",
   "active",
   "external"
  ],
  "enums": {
   "variant": [
    "default",
    "muted",
    "nav"
   ],
   "underline": [
    "hover",
    "always",
    "never"
   ]
  },
  "fallbacks": {
   "variant": "default",
   "underline": "hover"
  },
  "slug": "link"
 },
 "arc-menubar": {
  "attrs": [
   "items",
   "label"
  ],
  "slug": "menubar"
 },
 "arc-nav-item": {
  "attrs": [
   "href",
   "active",
   "variant",
   "description"
  ],
  "enums": {
   "variant": [
    "default",
    "primary",
    "muted"
   ]
  },
  "fallbacks": {
   "variant": "default"
  },
  "slug": "navigation-menu"
 },
 "arc-navigation-menu": {
  "attrs": [
   "label"
  ],
  "slug": "navigation-menu"
 },
 "arc-page-indicator": {
  "attrs": [
   "count",
   "value",
   "clickable",
   "label"
  ],
  "slug": "page-indicator"
 },
 "arc-pagination": {
  "attrs": [
   "total",
   "current",
   "siblings",
   "compact",
   "label"
  ],
  "slug": "pagination"
 },
 "arc-rail": {
  "attrs": [
   "items",
   "value",
   "expanded",
   "label"
  ],
  "slug": "rail"
 },
 "arc-scroll-spy": {
  "attrs": [
   "active",
   "offset",
   "progress",
   "heading",
   "label"
  ],
  "enums": {
   "progress": [
    "none",
    "ring",
    "read",
    "both"
   ]
  },
  "fallbacks": {
   "progress": "none"
  },
  "slug": "scroll-spy"
 },
 "arc-scroll-to-top": {
  "attrs": [
   "threshold",
   "smooth",
   "position",
   "offset",
   "label",
   "no-smooth"
  ],
  "enums": {
   "position": [
    "bottom-right",
    "bottom-left"
   ]
  },
  "fallbacks": {
   "position": "bottom-right"
  },
  "slug": "scroll-to-top"
 },
 "arc-sidebar-link": {
  "attrs": [
   "href",
   "active",
   "level",
   "icon",
   "external"
  ],
  "slug": "sidebar"
 },
 "arc-sidebar-section": {
  "attrs": [
   "heading",
   "collapsible",
   "open",
   "icon",
   "no-open"
  ],
  "slug": "sidebar"
 },
 "arc-sidebar": {
  "attrs": [
   "active",
   "collapsed",
   "position",
   "width",
   "glow",
   "label"
  ],
  "enums": {
   "position": [
    "left",
    "right"
   ]
  },
  "fallbacks": {
   "position": "left"
  },
  "slug": "sidebar"
 },
 "arc-skip-link": {
  "attrs": [
   "target"
  ],
  "slug": "skip-link"
 },
 "arc-spy-link": {
  "attrs": [
   "target",
   "level"
  ],
  "slug": "scroll-spy"
 },
 "arc-stepper-nav": {
  "attrs": [
   "steps",
   "active",
   "linear"
  ],
  "slug": "stepper-nav"
 },
 "arc-tab": {
  "attrs": [
   "label",
   "disabled"
  ],
  "slug": "tabs"
 },
 "arc-tabs": {
  "attrs": [
   "selected",
   "align",
   "variant",
   "orientation",
   "label"
  ],
  "enums": {
   "align": [
    "start",
    "center",
    "end"
   ],
   "variant": [
    "underline",
    "pills"
   ],
   "orientation": [
    "horizontal",
    "vertical"
   ]
  },
  "fallbacks": {
   "align": "start",
   "variant": "underline",
   "orientation": "horizontal"
  },
  "slug": "tabs"
 },
 "arc-top-bar": {
  "attrs": [
   "heading",
   "home-href",
   "scrolled",
   "immersive",
   "fixed",
   "contained",
   "menu-open",
   "mobile-menu",
   "menu-position",
   "mobile-center",
   "nav-align"
  ],
  "enums": {
   "mobile-menu": [
    "sidebar",
    "nav",
    "none"
   ],
   "mobile-center": [
    "center",
    "end",
    "hidden"
   ],
   "nav-align": [
    "left",
    "center",
    "right"
   ]
  },
  "fallbacks": {
   "mobile-menu": "sidebar",
   "mobile-center": "center",
   "nav-align": "center"
  },
  "slug": "top-bar"
 },
 "arc-tree-item": {
  "attrs": [
   "label",
   "value",
   "icon",
   "expanded"
  ],
  "slug": "tree-view"
 },
 "arc-tree-view": {
  "attrs": [
   "label"
  ],
  "slug": "tree-view"
 },
 "arc-menu-divider": {
  "attrs": [],
  "slug": "context-menu"
 },
 "arc-menu-item": {
  "attrs": [
   "label",
   "shortcut",
   "disabled",
   "icon",
   "value"
  ],
  "slug": "context-menu"
 },
 "arc-menu-label": {
  "attrs": [
   "label"
  ],
  "slug": "context-menu"
 },
 "arc-option": {
  "attrs": [
   "value",
   "label",
   "disabled"
  ],
  "slug": "combobox"
 },
 "arc-blockquote": {
  "attrs": [
   "cite",
   "variant"
  ],
  "enums": {
   "variant": [
    "default",
    "accent"
   ]
  },
  "fallbacks": {
   "variant": "default"
  },
  "slug": "blockquote"
 },
 "arc-code-block": {
  "attrs": [
   "language",
   "label",
   "filename",
   "code",
   "variant",
   "prompt",
   "line-numbers",
   "highlight",
   "diff",
   "wrap",
   "max-lines"
  ],
  "enums": {
   "variant": [
    "default",
    "window",
    "basic"
   ]
  },
  "fallbacks": {
   "variant": "default"
  },
  "slug": "code-block"
 },
 "arc-code-group": {
  "attrs": [
   "selected",
   "sync-key",
   "label"
  ],
  "slug": "code-group"
 },
 "arc-gradient-text": {
  "attrs": [
   "variant",
   "gradient",
   "animated"
  ],
  "enums": {
   "variant": [
    "accent",
    "display",
    "sunset",
    "ocean",
    "custom"
   ]
  },
  "fallbacks": {
   "variant": "accent"
  },
  "slug": "gradient-text"
 },
 "arc-highlight": {
  "attrs": [
   "text",
   "query",
   "case-sensitive"
  ],
  "slug": "highlight"
 },
 "arc-kbd": {
  "attrs": [],
  "slug": "kbd"
 },
 "arc-keyboard-map": {
  "attrs": [
   "layout",
   "highlight",
   "labels",
   "platform",
   "caption",
   "no-labels"
  ],
  "enums": {
   "layout": [
    "compact",
    "ansi"
   ],
   "platform": [
    "auto",
    "mac",
    "win"
   ]
  },
  "fallbacks": {
   "layout": "compact",
   "platform": "auto"
  },
  "slug": "keyboard-map"
 },
 "arc-markdown": {
  "attrs": [
   "content"
  ],
  "slug": "markdown"
 },
 "arc-number-format": {
  "attrs": [
   "value",
   "type",
   "locale",
   "currency",
   "decimals",
   "notation"
  ],
  "enums": {
   "type": [
    "number",
    "currency",
    "percent",
    "compact"
   ],
   "notation": [
    "standard",
    "compact"
   ]
  },
  "fallbacks": {
   "type": "number",
   "notation": "standard"
  },
  "slug": "number-format"
 },
 "arc-prose": {
  "attrs": [
   "size"
  ],
  "enums": {
   "size": [
    "sm",
    "md",
    "lg"
   ]
  },
  "fallbacks": {
   "size": "md"
  },
  "slug": "prose"
 },
 "arc-terminal": {
  "attrs": [
   "lines",
   "prompt",
   "title",
   "speed",
   "autoplay",
   "loop",
   "no-autoplay"
  ],
  "slug": "terminal"
 },
 "arc-text": {
  "attrs": [
   "variant",
   "as"
  ],
  "enums": {
   "variant": [
    "display",
    "heading",
    "body",
    "muted",
    "ghost",
    "accent",
    "label",
    "wordmark",
    "code"
   ],
   "as": [
    "p",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "span"
   ]
  },
  "fallbacks": {
   "variant": "body",
   "as": "p"
  },
  "slug": "text"
 },
 "arc-time-ago": {
  "attrs": [
   "datetime",
   "live",
   "locale",
   "no-live"
  ],
  "slug": "time-ago"
 },
 "arc-truncate": {
  "attrs": [
   "lines",
   "expanded"
  ],
  "slug": "truncate"
 },
 "arc-typewriter": {
  "attrs": [
   "text",
   "speed",
   "delay",
   "cursor",
   "loop",
   "nowrap",
   "pause-end",
   "no-cursor"
  ],
  "slug": "typewriter"
 }
};
