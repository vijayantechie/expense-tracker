import { describe, expect, it } from "vitest";
import { parseBankSms, splitMessages } from "@/lib/sms-parser";

// Sample messages in the style Indian banks and UPI apps send (made up, not real accounts).
const cases: { name: string; sms: string; expected: Partial<ReturnType<typeof parseBankSms>> | null }[] = [
  {
    name: "UPI debit to a VPA",
    sms: "Rs.450.00 debited from A/c XX1234 on 05-12-26 to VPA swiggy.instamart@axisbank (UPI Ref No 634512345678). Not you? Call 18002586161",
    expected: { type: "EXPENSE", amount: 450, date: "2026-12-05", last4: "1234", refNo: "634512345678", merchant: "Swiggy Instamart" },
  },
  {
    name: "Sent Rs to a person",
    sms: "Sent Rs.3,500.00 From HDFC Bank A/C *1234 To RAMESH KUMAR On 01/12/26 Ref 634598765432 Not You? Call 18002586161",
    expected: { type: "EXPENSE", amount: 3500, date: "2026-12-01", last4: "1234", refNo: "634598765432", merchant: "Ramesh Kumar" },
  },
  {
    name: "Debit with 'credited' to the merchant",
    sms: "Dear UPI user A/C X5678 debited by 1200.0 on date 06Dec26 trf to BIGBASKET Refno 401234567890. If not u? call 1800111109. -SBI",
    expected: { type: "EXPENSE", amount: 1200, date: "2026-12-06", last4: "5678", refNo: "401234567890", merchant: "Bigbasket" },
  },
  {
    name: "Card spend at a merchant",
    sms: "INR 2,999.00 spent on ICICI Bank Card XX9012 on 03-Dec-26 at AMAZON PAY IN. Avl Limit: INR 1,47,001.00. If not you, call 1800 2662",
    expected: { type: "EXPENSE", amount: 2999, date: "2026-12-03", last4: "9012", merchant: "Amazon Pay In" },
  },
  {
    name: "Salary credit (balance amount ignored)",
    sms: "Your A/c XXXXXX1234 is credited with INR 52,000.00 on 01-12-2026 by NEFT from ACME TECHNOLOGIES PVT LTD. Avl Bal INR 70,335.00",
    expected: { type: "INCOME", amount: 52000, date: "2026-12-01", last4: "1234" },
  },
  {
    name: "UPI money received",
    sms: "Received Rs.2000.00 in your a/c XX1234 from priya.s@okicici on 2026-12-04. UPI Ref: 634511112222",
    expected: { type: "INCOME", amount: 2000, date: "2026-12-04", last4: "1234", refNo: "634511112222", merchant: "Priya S" },
  },
  {
    name: "ATM withdrawal",
    sms: "Rs 5000 withdrawn at ATM from A/c XX1234 on 02/12/2026. Avl bal Rs 12,000",
    expected: { type: "EXPENSE", amount: 5000, date: "2026-12-02", last4: "1234" },
  },
  {
    name: "Kotak UPI with no space after date",
    sms: "Sent Rs.250.00 from Kotak Bank AC X4321 to zomato.order@ybl on 06-12-26.UPI Ref 634599990000. Not you, https://kotak.com/fraud",
    expected: { type: "EXPENSE", amount: 250, date: "2026-12-06", last4: "4321", refNo: "634599990000", merchant: "Zomato Order" },
  },
  {
    name: "Credit card spend, 'Rs' after a word",
    sms: "Transaction alert: You've spent Rs 1,180.50 on your Axis Bank Credit Card no. XX7788 at UBER INDIA on 04-12-2026 18:22:10 IST. Available limit Rs 48,000",
    expected: { type: "EXPENSE", amount: 1180.5, date: "2026-12-04", last4: "7788", merchant: "Uber India" },
  },
  {
    name: "Refund is income",
    sms: "Refund of Rs.349.00 has been credited to your A/c XX1234 from FLIPKART on 05-12-26.",
    expected: { type: "INCOME", amount: 349, date: "2026-12-05", last4: "1234", merchant: "Flipkart" },
  },
  {
    name: "IMPS credit with balance first is not confused",
    sms: "Avl Bal Rs.10,000.00. A/c XX1234 credited with Rs.1,500.00 on 07/12/26 IMPS Ref 734512340000 from SURESH",
    expected: { type: "INCOME", amount: 1500, date: "2026-12-07", last4: "1234", refNo: "734512340000", merchant: "Suresh" },
  },
  { name: "OTP is ignored", sms: "123456 is your OTP for txn of Rs.450.00 at SWIGGY. Valid for 5 mins. Do not share.", expected: null },
  { name: "Future debit is ignored", sms: "Rs.799 will be debited from your A/c XX1234 on 08-12-26 towards ACT Fibernet autopay.", expected: null },
  { name: "Bill reminder is ignored", sms: "Your credit card bill of Rs.4,200 is due on 15-12-2026. Pay now to avoid charges.", expected: null },
  { name: "Collect request is ignored", sms: "RAMESH has requested money of Rs.500 from you on Google Pay. Pay or decline.", expected: null },
  { name: "Failed payment is ignored", sms: "Your payment of Rs.300 to ZOMATO has failed. Any amount debited will be refunded.", expected: null },
  { name: "Non-bank message is ignored", sms: "Hi, are we still meeting at 6 today?", expected: null },
];

describe("parseBankSms", () => {
  for (const c of cases) {
    it(c.name, () => {
      const r = parseBankSms(c.sms);
      if (c.expected === null) expect(r).toBeNull();
      else expect(r).toMatchObject(c.expected);
    });
  }
});

describe("splitMessages", () => {
  it("splits pasted messages on blank lines", () => {
    expect(splitMessages("one\nline two\n\n\nthree\n")).toEqual(["one\nline two", "three"]);
  });
});
