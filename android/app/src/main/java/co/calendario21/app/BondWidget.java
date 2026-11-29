package co.calendario21.app;

import android.content.*;
import androidx.work.*;
import java.util.UUID;

public class BondWidget extends NextPlanWidget {
  static final String SEND = "co.calendario21.app.GESTURE";

  @Override public void onReceive(Context c, Intent intent) {
    super.onReceive(c, intent);
    if (!SEND.equals(intent.getAction())) return;
    String kind = intent.getStringExtra("kind");
    if (!"heart".equals(kind) && !"hug".equals(kind) && !"thinking".equals(kind)) return;
    try {
      org.json.JSONObject session = SecureStore.read(c, "session");
      if (session == null || !"device".equals(session.optString("kind"))) {
        GestureWorker.status(c, "Vincula los widgets en la app");
        return;
      }
      GestureWorker.status(c, "Enviando… ♡");
      WorkManager.getInstance(c).enqueueUniqueWork("nc21-gesture", ExistingWorkPolicy.KEEP,
          new OneTimeWorkRequest.Builder(GestureWorker.class)
              .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
              .setInputData(new Data.Builder().putString("kind", kind)
                  .putString("request", UUID.randomUUID().toString())
                  .putString("device", session.getString("device_id"))
                  .putLong("created", System.currentTimeMillis()).build()).build());
    } catch (Exception e) { GestureWorker.status(c, "No se pudo enviar"); }
  }
}
