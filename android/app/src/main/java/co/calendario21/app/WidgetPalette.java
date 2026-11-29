package co.calendario21.app;

import org.json.JSONObject;

/** Colors generated from the same CSS theme definitions used by the web calendar. */
final class WidgetPalette {
  final String name;
  final int ink, muted, accent, surface;

  WidgetPalette(JSONObject themes, JSONObject settings, String frame) throws Exception {
    String selected =
        frame.equals("app")
            ? settings.optString("theme", "romance")
            : frame.equals("rose") ? "romance" : frame;
    name = themes.has(selected) ? selected : "romance";
    JSONObject theme = themes.getJSONObject(name);
    ink = color(theme.getString("ink"));
    muted = color(theme.optString("widgetMuted", theme.getString("muted")));
    surface = color(theme.getString("surface"));
    String custom = settings.optString("accent_color", "");
    accent =
        color(
            frame.equals("app") && custom.matches("#[a-fA-F0-9]{6}")
                ? custom
                : theme.getString("rose"));
  }

  static int color(String value) {
    if (value.matches("#[a-fA-F0-9]{3}"))
      value =
          "#"
              + value.charAt(1)
              + value.charAt(1)
              + value.charAt(2)
              + value.charAt(2)
              + value.charAt(3)
              + value.charAt(3);
    if (!value.matches("#[a-fA-F0-9]{6}"))
      throw new IllegalArgumentException("Invalid theme color");
    return (int) (0xff000000L | Long.parseLong(value.substring(1), 16));
  }

  int restInk() {
    boolean dark = name.equals("night") || name.equals("midnight") || name.equals("charcoal");
    double weight = dark ? .75 : .70;
    int base = dark ? 255 : 0;
    int r = (int)Math.round(((accent >> 16) & 255)*weight + base*(1-weight));
    int g = (int)Math.round(((accent >> 8) & 255)*weight + base*(1-weight));
    int b = (int)Math.round((accent & 255)*weight + base*(1-weight));
    return 0xff000000 | (r << 16) | (g << 8) | b;
  }
}
