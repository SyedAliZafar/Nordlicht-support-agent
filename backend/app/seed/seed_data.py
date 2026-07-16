"""
Seed data for the Nordlicht Gear demo: knowledge-base articles (embedded
into pgvector at seed time) and mock orders. Idempotent — safe to re-run.
"""
from sqlalchemy.orm import Session
from sqlalchemy import select, func
from app.models.models import KBArticle, Order, OrderStatus
from app.services.embeddings import embed

KB_ARTICLES = [
    ("Standard shipping times", "shipping",
     "Standard shipping within Germany takes 2-4 business days. EU shipping takes 4-7 business days. "
     "International shipping outside the EU takes 7-14 business days. All orders over €75 ship free; "
     "below that, standard shipping costs €4.95 within Germany and €9.95 for the rest of the EU."),
    ("Express shipping", "shipping",
     "Express shipping (1-2 business days within Germany, 2-3 within the EU) is available at checkout "
     "for €12.95. Express orders placed before 14:00 CET ship the same day. Express shipping is not "
     "available for tents and other oversized items."),
    ("Order tracking", "shipping",
     "Once your order ships you'll receive a tracking number by email. Tracking updates can take up to "
     "24 hours to appear after the shipping confirmation. If your tracking hasn't updated in 3 or more "
     "days, contact support with your order number."),
    ("Return policy", "returns",
     "Unused items in original packaging can be returned within 30 days of delivery for a full refund. "
     "Used or washed items cannot be returned unless defective. Return shipping within Germany is free "
     "with our prepaid label; international customers pay return shipping themselves."),
    ("How to start a return", "returns",
     "To start a return, log into your account, open the order, and click 'Return items'. You'll get a "
     "prepaid DHL label by email (Germany only). Pack the items in the original packaging, attach the "
     "label, and drop the parcel at any DHL point. Refunds are processed within 5-7 business days of "
     "the return arriving at our warehouse."),
    ("Exchanges", "returns",
     "We don't offer direct exchanges. To exchange an item, return it for a refund and place a new "
     "order. If the replacement is for a defective item, contact support first — we'll cover the new "
     "shipping cost."),
    ("Warranty coverage", "warranty",
     "All Nordlicht Gear own-brand products carry a 2-year warranty against manufacturing defects. "
     "Third-party brands carry the manufacturer's own warranty (typically 1-2 years). The warranty "
     "covers material and workmanship defects; it does not cover normal wear, misuse, or damage from "
     "improper care."),
    ("Warranty claims", "warranty",
     "To make a warranty claim, contact support with your order number, photos of the defect, and a "
     "short description. Claims are reviewed within 3 business days. Approved claims receive a repair, "
     "replacement, or refund depending on stock and the age of the product."),
    ("Sizing help for jackets", "sizing",
     "Our jackets run true to size with a regular European fit. If you're between sizes or plan to "
     "layer underneath, we recommend sizing up. Each product page has a detailed size chart with chest, "
     "waist, and sleeve measurements in centimeters."),
    ("Sizing help for hiking boots", "sizing",
     "Hiking boots should have a thumb's width of space in front of your longest toe. Our boots run "
     "slightly narrow; wide-footed customers should choose the WD variants where available. We recommend "
     "trying boots on in the afternoon when feet are slightly swollen, wearing your hiking socks."),
    ("Payment methods", "payments",
     "We accept Visa, Mastercard, American Express, PayPal, Klarna (invoice and installments), Apple Pay, "
     "and Google Pay. Klarna invoice gives you 14 days to pay after shipment. We do not accept cash on "
     "delivery or bank transfer for new customers."),
    ("Refund timing", "payments",
     "Refunds are issued to the original payment method within 5-7 business days after we receive and "
     "inspect your return. Klarna invoice refunds appear as a correction on your Klarna statement. If a "
     "refund hasn't arrived after 10 business days, contact support with your order number."),
    ("Damaged or wrong item received", "returns",
     "If your order arrived damaged or you received the wrong item, contact support within 7 days of "
     "delivery with photos. We'll send a replacement or refund immediately — you don't pay return "
     "shipping for our mistakes."),
    ("Canceling or changing an order", "shipping",
     "Orders can be canceled or changed while still in 'processing' status — usually within 2 hours of "
     "placing them. Once an order ships it can no longer be changed, but you can return it after "
     "delivery under the normal return policy."),
    ("Repair service", "warranty",
     "Beyond warranty, we offer paid repairs for zippers, seams, and waterproofing on own-brand gear. "
     "Repair quotes are free: send photos to support and we'll estimate the cost and turnaround, "
     "typically 2-3 weeks including shipping."),
]

ORDERS = [
    ("NG-1042", "anna.schmidt@example.com", [{"name": "Fjell Pro Rain Jacket (M)", "qty": 1, "price": 149.95}],
     OrderStatus.IN_TRANSIT, "DHL-559120384211", "2026-07-15", 149.95),
    ("NG-1043", "jonas.weber@example.com", [{"name": "Trekker WD Hiking Boots (44)", "qty": 1, "price": 179.90},
                                             {"name": "Merino Hiking Socks 3-pack", "qty": 1, "price": 29.95}],
     OrderStatus.PROCESSING, None, None, 209.85),
    ("NG-1044", "lisa.mueller@example.com", [{"name": "Ultralight 2P Tent", "qty": 1, "price": 349.00}],
     OrderStatus.DELIVERED, "DHL-559120384455", "2026-07-08", 349.00),
    ("NG-1045", "tom.krause@example.com", [{"name": "Alpin Down Sleeping Bag -5C", "qty": 1, "price": 219.95}],
     OrderStatus.SHIPPED, "DHL-559120385102", "2026-07-14", 219.95),
    ("NG-1046", "anna.schmidt@example.com", [{"name": "Trail Running Cap", "qty": 2, "price": 24.95}],
     OrderStatus.RETURN_REQUESTED, "DHL-559120383900", "2026-07-05", 49.90),
    ("NG-1047", "erik.novak@example.com", [{"name": "Fjell Pro Rain Jacket (L)", "qty": 1, "price": 149.95}],
     OrderStatus.REFUNDED, "DHL-559120382731", "2026-06-28", 149.95),
]


def seed(db: Session) -> dict:
    counts = {"kb_articles": 0, "orders": 0}

    existing_kb = db.execute(select(func.count()).select_from(KBArticle)).scalar()
    if existing_kb == 0:
        for title, category, content in KB_ARTICLES:
            db.add(KBArticle(title=title, category=category, content=content,
                             embedding=embed(f"{title}\n{content}")))
            counts["kb_articles"] += 1

    existing_orders = db.execute(select(func.count()).select_from(Order)).scalar()
    if existing_orders == 0:
        for order_number, email, items, status, tracking, eta, total in ORDERS:
            db.add(Order(order_number=order_number, customer_email=email, items=items,
                         status=status, tracking_number=tracking, estimated_delivery=eta, total=total))
            counts["orders"] += 1

    db.commit()
    return counts
