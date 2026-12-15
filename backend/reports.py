from io import BytesIO
from pathlib import Path
from openpyxl import Workbook
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from fastapi import Response
from .models import User


def report(db, orders, start, end, fmt):
    rows = [["Заказ", "Курьер", "Время доставки (МСК)", "Вручён"]]
    for o in orders:
        if str(start) <= o.day <= str(end):
            rows.append(
                [
                    str(o.id),
                    db.get(User, o.courier).name if o.courier else "Не назначен",
                    o.delivered or f"{o.day} {o.hour}:00–{o.hour+1}:00",
                    "Да" if o.delivered else "Нет",
                ]
            )
    out = BytesIO()
    if fmt == "xlsx":
        book = Workbook()
        sheet = book.active
        sheet.title = "Доставки"
        for row in rows:
            sheet.append(row)
        for key, width in zip("ABCD", [14, 25, 32, 14]):
            sheet.column_dimensions[key].width = width
        book.save(out)
        mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    else:
        font = next(
            p
            for p in [
                "C:/Windows/Fonts/arial.ttf",
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            ]
            if Path(p).exists()
        )
        pdfmetrics.registerFont(TTFont("Body", font))
        pdf = Canvas(out)
        for i, row in enumerate(rows):
            if i and i % 35 == 0:
                pdf.showPage()
            pdf.setFont("Body", 11)
            if i % 35 == 0:
                pdf.drawString(35, 800, f"Отчёт по доставкам   {start} — {end}")
            for x, value in zip([35, 115, 255, 480], row):
                pdf.drawString(x, 760 - i % 35 * 20, value)
        pdf.save()
        mime = "application/pdf"
    return Response(
        out.getvalue(),
        media_type=mime,
        headers={"Content-Disposition": f'attachment; filename="deliveries.{fmt}"'},
    )
