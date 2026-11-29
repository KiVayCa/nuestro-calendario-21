package co.calendario21.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;

final class NotificationChannels {
  private static final String[][] MODULES = {
    {"calendar","Calendario y planes"}, {"vinculo","Nuestro vínculo"},
    {"memories","Recuerdos"}, {"letters","Cartas y música"},
    {"dates","Fechas especiales"}, {"budget","Presupuesto"},
    {"question","Conociéndonos"}, {"tasks","Pendientes"},
    {"aventuras","Aventuras"}, {"futuro","Nuestro futuro"},
    {"juegos","Juegos"}, {"matrimonio","Nuestro matrimonio"}, {"fe","Nuestra fe"},
    {"musica","Nuestra música"}, {"capsulas","Cápsulas del tiempo"},
    {"dreams","Sueños y metas"}, {"places","Lugares"}, {"challenges","Retos"},
    {"other","Otros avisos"}
  };
  static void create(Context context) {
    NotificationManager manager = context.getSystemService(NotificationManager.class);
    if (manager == null) return;
    NotificationChannel old = manager.getNotificationChannel("calendar_updates");
    int importance = old == null ? NotificationManager.IMPORTANCE_DEFAULT : old.getImportance();
    for (String[] module : MODULES)
      manager.createNotificationChannel(new NotificationChannel("nc21_"+module[0],module[1],importance));
  }
  static String forTab(String tab) {
    for (String[] module : MODULES) if (module[0].equals(tab)) return "nc21_"+tab;
    return "nc21_other";
  }
}
