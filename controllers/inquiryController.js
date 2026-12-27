import Inquiry from '../models/Inquiry.js';
import Product from '../models/Product.js';
import { inquiryReceived } from '../services/pushService.js';
import { notFound } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/helpers.js';

export async function createQuote(req, res) {
  const data = req.valid.body;
  const product = data.product ? await Product.findOne({ _id: data.product, isActive: true }).select('name') : null;
  if (data.product && !product) throw notFound('Product');
  const inquiry = await Inquiry.create({ ...data, type: 'quote', productName: product?.name ?? '', subject: product ? `Quotation for ${product.name}` : 'Quotation request', user: req.user?._id });
  await inquiryReceived(inquiry);
  res.status(201).json({ message: 'Your quotation request has been received. We will reply by email or phone.' });
}
export async function createContact(req, res) {
  const inquiry = await Inquiry.create({ ...req.valid.body, type: 'contact', user: req.user?._id });
  await inquiryReceived(inquiry);
  res.status(201).json({ message: 'Thank you. Your message has been received.' });
}
export async function listInquiries(req, res) {
  const { search, type, status, ...page } = req.valid.query;
  const filter = { ...(search && searchFilter(search, ['name', 'email', 'company', 'subject', 'phone'])), ...(type && { type }), ...(status && { status }) };
  res.json(await paginate(Inquiry.find(filter).sort('-createdAt').populate('product', 'name slug'), Inquiry.countDocuments(filter), page));
}
export async function updateInquiry(req, res) {
  const inquiry = await Inquiry.findByIdAndUpdate(req.valid.params.id, req.valid.body, { returnDocument: 'after' }).populate('product', 'name slug');
  if (!inquiry) throw notFound('Message');
  res.json({ inquiry });
}
export async function deleteInquiry(req, res) {
  if (!(await Inquiry.findByIdAndDelete(req.valid.params.id))) throw notFound('Message');
  res.json({ message: 'Message deleted.' });
}
