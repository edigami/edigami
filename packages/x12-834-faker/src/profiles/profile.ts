// Layered profiles (RFC 00002, decision 6). A profile supplies default values
// for an 834; layers stack in a fixed order, and the higher layer wins:
//
//   scenario override > receiver > sender > base
//
// - base: TR3 structure only, plus edigami's placeholders. It sets every
//   value, so a resolved profile is never missing one.
// - sender: one sender's companion guide, for example `hcaPebb`.
// - receiver: one carrier, typed to its sender, for example `ump`. It also
//   declares the lines of business and plans the carrier offers.
// - scenario: plain values a scenario pins, with no citation.
//
// Every profile value carries its source. Sender and receiver values cite
// their guide (`HCA-4.12 #75`: the row in the guide's SORT column), so a
// resolved value can always say where it came from.
//
// Profiles are passed explicitly; there is no default sender or receiver.
import type { Header, InsuranceLine } from '../model.ts';

/** The values a profile can supply. Each names the X12 element it fills. */
export interface ProfileValues {
  /** ISA05. */
  readonly senderQualifier: string;
  /** ISA06. */
  readonly senderId: string;
  /** ISA07. */
  readonly receiverQualifier: string;
  /** ISA08. */
  readonly receiverId: string;
  /** ISA15: `T` test, `P` production. */
  readonly usage: 'P' | 'T';
  /** GS02. */
  readonly groupSenderCode: string;
  /** GS03. */
  readonly groupReceiverCode: string;
  /** 1000A N102. */
  readonly sponsorName: string;
  /** 1000A N103. */
  readonly sponsorIdQualifier: string;
  /** 1000A N104. */
  readonly sponsorId: string;
  /** 1000B N102. */
  readonly payerName: string;
  /** 1000B N103. */
  readonly payerIdQualifier: string;
  /** 1000B N104. */
  readonly payerId: string;
  /** 2000 REF*1L. */
  readonly groupNumber: string;
  /** INS08. */
  readonly employmentStatus: string;
  /**
   * REF*38 after BGN: the master policy number, or `undefined` to leave the
   * segment out. One number for every file, or one per kind of file
   * (`PolicyNumberByFile`). A scenario can't pin `undefined`: an override of
   * `undefined` falls through to the profiles.
   */
  readonly masterPolicyNumber: string | PolicyNumberByFile | undefined;
}

/**
 * A master policy number that depends on the kind of file (BGN08), as
 * UnitedHealthcare's does from HCA (HCA-4.12 #45).
 */
export interface PolicyNumberByFile {
  /** BGN08 `2`: changes only. */
  readonly changes: string;
  /** BGN08 `4`: the full file (audit). */
  readonly fullFile: string;
}

/** The REF*38 value a file of this kind (BGN08) carries, if any. */
export function policyNumberFor(
  value: ProfileValues['masterPolicyNumber'],
  action: Header['action'],
): string | undefined {
  if (value === undefined || typeof value === 'string') {
    return value;
  }
  return action === '2' ? value.changes : value.fullFile;
}

/** The name of one profile value. */
export type ProfileKey = keyof ProfileValues;

/** A value and where it comes from. */
export interface Cited<T> {
  readonly value: T;
  /** A citation such as `HCA-4.12 #75`, or why edigami chose the value. */
  readonly source: string;
}

/** Cited values for some or all keys. */
export type CitedValues = {
  readonly [K in ProfileKey]: Cited<ProfileValues[K]>;
};

/** The bottom layer: it sets every value. */
export interface BaseProfile {
  readonly kind: 'base';
  readonly name: 'base';
  readonly values: CitedValues;
}

/** One sender's rules, from its companion guide. */
export interface SenderProfile<Name extends string = string> {
  readonly kind: 'sender';
  readonly name: Name;
  /** The guide that is the Level 3 authority (RFC 00002, decision 3). */
  readonly authority: string;
  readonly values: Partial<CitedValues>;
}

/** A plan a carrier offers: its HD04 code and line of business. */
export interface Plan {
  /** HD04. */
  readonly code: string;
  /** HD03. */
  readonly line: InsuranceLine;
  /** The plan's name in the guide. */
  readonly name: string;
  /**
   * Whether the plan is for Medicare members only, such as a Medicare
   * Supplement plan. The builder refuses it for a member with no INS06
   * Medicare plan code. Default: left out, for anyone.
   */
  readonly medicare?: true;
  readonly source: string;
}

/** One carrier, typed to the sender that sends to it. */
export interface ReceiverProfile<Sender extends string = string> {
  readonly kind: 'receiver';
  readonly name: string;
  /** The sender profile this receiver belongs to. */
  readonly sender: Sender;
  /** The lines of business the carrier offers. */
  readonly lines: Cited<readonly InsuranceLine[]>;
  readonly plans: readonly Plan[];
  readonly values: Partial<CitedValues>;
}

/** The layer a resolved value came from. */
export type Layer = 'base' | 'sender' | 'receiver' | 'scenario';

/** Where a resolved value came from. */
export interface Provenance {
  readonly layer: Layer;
  /** The profile's name, or `scenario`. */
  readonly profile: string;
  readonly source: string;
}

/** Every value, after the layers are stacked. */
export interface ResolvedProfile {
  readonly values: ProfileValues;
  readonly provenance: { readonly [K in ProfileKey]: Provenance };
}

/** The layers to stack. Each one is required; overrides may be empty. */
export interface ProfileLayers<Sender extends string> {
  readonly base: BaseProfile;
  readonly sender: SenderProfile<Sender>;
  readonly receiver: ReceiverProfile<NoInfer<Sender>>;
  /**
   * Values the scenario pins. They win over every profile. A key that is
   * present pins its value even when the value is undefined.
   */
  readonly overrides?: Partial<ProfileValues>;
}

/**
 * Stacks the layers: scenario override > receiver > sender > base.
 * Throws if the receiver belongs to a different sender.
 */
export function resolveProfile<Sender extends string>(
  layers: ProfileLayers<Sender>,
): ResolvedProfile {
  const { base, sender, receiver, overrides = {} } = layers;
  if (receiver.sender !== sender.name) {
    throw new Error(
      `receiver profile '${receiver.name}' belongs to sender '${receiver.sender}', not '${sender.name}'`,
    );
  }
  const values: Record<string, unknown> = {};
  const provenance: Record<string, Provenance> = {};
  for (const key of Object.keys(base.values) as ProfileKey[]) {
    const fromReceiver = receiver.values[key];
    const fromSender = sender.values[key];
    // A key the scenario sets is pinned even when its value is undefined:
    // a cross-check pins "no REF*38" that way (cross-checks/pins.ts).
    if (Object.hasOwn(overrides, key)) {
      values[key] = overrides[key];
      provenance[key] = {
        layer: 'scenario',
        profile: 'scenario',
        source: 'scenario override',
      };
    } else if (fromReceiver !== undefined) {
      values[key] = fromReceiver.value;
      provenance[key] = cite('receiver', receiver.name, fromReceiver);
    } else if (fromSender !== undefined) {
      values[key] = fromSender.value;
      provenance[key] = cite('sender', sender.name, fromSender);
    } else {
      const fromBase = base.values[key];
      values[key] = fromBase.value;
      provenance[key] = cite('base', base.name, fromBase);
    }
  }
  return {
    values: values as unknown as ProfileValues,
    provenance: provenance as ResolvedProfile['provenance'],
  };
}

function cite(
  layer: Layer,
  profile: string,
  value: Cited<unknown>,
): Provenance {
  return { layer, profile, source: value.source };
}
