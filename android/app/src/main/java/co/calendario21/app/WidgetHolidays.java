package co.calendario21.app;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

/** Mirrors the Colombian holiday rules in src/calendar.js. */
final class WidgetHolidays {
  static LocalDate nextRest(LocalDate day) {
    for (int offset=0; offset<=7; offset++) {
      LocalDate candidate=day.plusDays(offset);
      if (candidate.getDayOfWeek()==DayOfWeek.SUNDAY || !names(candidate).isEmpty()) return candidate;
    }
    throw new IllegalStateException("No rest day");
  }
  private static void add(List<String> names, LocalDate day, LocalDate date, String name, boolean monday) {
    if (monday) date = date.with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
    if (day.equals(date)) names.add(name);
  }

  static List<String> names(LocalDate day) {
    int year = day.getYear();
    List<String> result = new ArrayList<>();
    Object[][] fixed = {
      {1,1,"Año Nuevo",false}, {1,6,"Reyes Magos",true}, {3,19,"San José",true},
      {5,1,"Día del Trabajo",false}, {6,29,"San Pedro y San Pablo",true},
      {7,20,"Independencia de Colombia",false}, {8,7,"Batalla de Boyacá",false},
      {8,15,"Asunción de la Virgen",true}, {10,12,"Diversidad Étnica y Cultural",true},
      {11,1,"Todos los Santos",true}, {11,11,"Independencia de Cartagena",true},
      {12,8,"Inmaculada Concepción",false}, {12,25,"Navidad",false}
    };
    for (Object[] item : fixed)
      add(result, day, LocalDate.of(year,(int)item[0],(int)item[1]), (String)item[2], (boolean)item[3]);
    if (year >= 2026) add(result,day,LocalDate.of(year,7,9),"Virgen de Chiquinquirá",true);
    int a=year%19,b=year/100,c=year%100,d=b/4,e=b%4,f=(b+8)/25,g=(b-f+1)/3;
    int h=(19*a+b-d-g+15)%30,i=c/4,k=c%4,l=(32+2*e+2*i-h-k)%7;
    int m=(a+11*h+22*l)/451,n=h+l-7*m+114;
    LocalDate easter=LocalDate.of(year,n/31,n%31+1);
    add(result,day,easter.minusDays(3),"Jueves Santo",false);
    add(result,day,easter.minusDays(2),"Viernes Santo",false);
    add(result,day,easter.plusDays(39),"Ascensión del Señor",true);
    add(result,day,easter.plusDays(60),"Corpus Christi",true);
    add(result,day,easter.plusDays(68),"Sagrado Corazón",true);
    return result;
  }
}
