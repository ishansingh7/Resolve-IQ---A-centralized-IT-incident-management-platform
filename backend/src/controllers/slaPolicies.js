import { POLICIES } from '@resolveiq/shared/sla';
import { SlaPolicy } from '../models/SlaPolicy.js';
import { HttpError } from '../utils/HttpError.js';

const POLICY_ID = 'resolution';

function policiesWith(targets) {
  return POLICIES.map(policy => ({ ...policy, hours: targets?.[policy.priority] ?? policy.hours }));
}

export async function effectivePolicies() {
  const policy = await SlaPolicy.findById(POLICY_ID).select('targets').lean();
  return policiesWith(policy?.targets);
}

export async function getPolicies(_req, res) {
  res.json(await effectivePolicies());
}

export async function updatePolicies(req, res) {
  const targets = {};
  for (const { priority } of POLICIES) {
    const value = req.body?.targets?.[priority];
    if (!Number.isInteger(value) || value < 1 || value > 720) {
      throw new HttpError(400, `Enter a whole number from 1 to 720 for the ${priority} target.`);
    }
    targets[priority] = value;
  }

  await SlaPolicy.updateOne({ _id: POLICY_ID }, {
    $set: { targets },
    $push: { activity: {
      actor: req.user._id,
      action: `Updated resolution targets (${Object.entries(targets).map(([priority, hours]) => `${priority} ${hours}h`).join(', ')})`,
      at: new Date(),
    } },
  }, { upsert: true });
  res.json(policiesWith(targets));
}
