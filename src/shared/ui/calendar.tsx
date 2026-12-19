import { DayPicker, type DayPickerProps } from "react-day-picker";
import { ptBR } from "react-day-picker/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "react-day-picker/style.css";
import "./calendar.css";

export function Calendar(props: DayPickerProps) {
  return (
    <DayPicker
      locale={ptBR}
      showOutsideDays={false}
      className="calendario-rdp"
      components={{
        Chevron: ({ orientation, ...resto }) =>
          orientation === "left" ? (
            <ChevronLeft {...resto} />
          ) : (
            <ChevronRight {...resto} />
          ),
      }}
      {...props}
    />
  );
}
