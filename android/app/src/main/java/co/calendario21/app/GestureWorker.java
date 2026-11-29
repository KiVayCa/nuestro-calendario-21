package co.calendario21.app;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.*;
import org.json.JSONObject;

public class GestureWorker extends Worker {
  public GestureWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c,p); }
  static void status(Context c, String message) {
    c.getSharedPreferences("appearance",0).edit().putString("bond_status",message).apply();
    WidgetRenderer.updateAll(c);
  }
  @NonNull @Override public Result doWork() {
    Context c = getApplicationContext();
    if (System.currentTimeMillis() - getInputData().getLong("created",0) > 300000) {
      status(c,"Caducó · vuelve a tocar"); return Result.failure();
    }
    try {
      JSONObject session = SecureStore.read(c,"session");
      if (session == null || !session.optString("device_id").equals(getInputData().getString("device"))) {
        status(c,"Vincula los widgets"); return Result.failure();
      }
      String result = new WidgetApi(c).sendGesture(session, getInputData().getString("kind"),getInputData().getString("request"));
      status(c, "sent".equals(result) ? "¡Enviado con amor! ♡" : "disabled".equals(result) ? "Activa el permiso en la app" : "Espera un momento ♡");
      return Result.success();
    } catch (Exception e) {
      if (getRunAttemptCount() < 2) return Result.retry();
      status(c,"No se pudo enviar · reintenta"); return Result.failure();
    }
  }
}
