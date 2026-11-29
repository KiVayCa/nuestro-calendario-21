package co.calendario21.app;

import java.time.LocalDate;
import org.junit.Test;
import static org.junit.Assert.*;

public class WidgetHolidaysTest {
  @Test public void observedHolidays() {
    assertTrue(WidgetHolidays.names(LocalDate.of(2026,7,13)).contains("Virgen de Chiquinquirá"));
    assertTrue(WidgetHolidays.names(LocalDate.of(2027,1,11)).contains("Reyes Magos"));
    assertTrue(WidgetHolidays.names(LocalDate.of(2027,3,25)).contains("Jueves Santo"));
    assertTrue(WidgetHolidays.names(LocalDate.of(2028,4,14)).contains("Viernes Santo"));
    assertTrue(WidgetHolidays.names(LocalDate.of(2027,12,25)).contains("Navidad"));
    assertTrue(WidgetHolidays.names(LocalDate.of(2026,7,9)).isEmpty());
    assertEquals(LocalDate.of(2026,12,8),WidgetHolidays.nextRest(LocalDate.of(2026,12,7)));
    assertEquals(LocalDate.of(2026,12,6),WidgetHolidays.nextRest(LocalDate.of(2026,12,5)));
  }
}
