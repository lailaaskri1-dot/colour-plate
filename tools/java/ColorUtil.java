public class ColorUtil {
    public static void main(String[] args) {
        if (args.length == 0) {
            System.out.println("{\"error\":\"Missing hex color\"}");
            return;
        }
        String hex = args[0].trim();
        if (hex.startsWith("#")) hex = hex.substring(1);
        if (!hex.matches("(?i)[0-9a-f]{6}")) {
            System.out.println("{\"error\":\"Invalid hex color\"}");
            return;
        }

        int r = Integer.parseInt(hex.substring(0, 2), 16);
        int g = Integer.parseInt(hex.substring(2, 4), 16);
        int b = Integer.parseInt(hex.substring(4, 6), 16);

        String base = toHex(r, g, b);
        String light = mix(r, g, b, 255, 255, 255, 0.35);
        String dark = mix(r, g, b, 17, 24, 39, 0.2);
        String deep = mix(r, g, b, 17, 24, 39, 0.4);

        System.out.println("{\"palette\":[\"" + light + "\",\"" + base + "\",\"" + dark + "\",\"" + deep + "\"]}");
    }

    private static String mix(int r1, int g1, int b1, int r2, int g2, int b2, double t) {
        int r = clamp((int) Math.round(r1 + (r2 - r1) * t));
        int g = clamp((int) Math.round(g1 + (g2 - g1) * t));
        int b = clamp((int) Math.round(b1 + (b2 - b1) * t));
        return toHex(r, g, b);
    }

    private static int clamp(int n) {
        return Math.max(0, Math.min(255, n));
    }

    private static String toHex(int r, int g, int b) {
        return String.format("#%02X%02X%02X", r, g, b);
    }
}
