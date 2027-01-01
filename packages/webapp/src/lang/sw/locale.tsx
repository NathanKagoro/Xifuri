// @ts-nocheck
export const locale = {
  mixed: {
    default: '${path} si sahihi',
    required: '${path} inahitajika ',
    oneOf: '${path} lazima iwe moja ya: ${values}',
    notOneOf: '${path} isiwe moja ya: ${values}',
    notType: ({ path }) => {
      return `${path} si sahihi`;
    },
    defined: '${path} lazima ijazwe',
  },
  string: {
    length: '${path} iwe na herufi ${length} kamili',
    min: '${path} iwe na angalau herufi ${min}',
    max: '${path} isizidi herufi ${max}',
    matches: '${path} lazima ilingane na: "${regex}"',
    email: '${path} iwe barua pepe sahihi',
    url: '${path} iwe anwani sahihi ya tovuti',
    trim: '${path} isiwe na nafasi mwanzoni au mwishoni',
    lowercase: '${path} iwe kwa herufi ndogo',
    uppercase: '${path} iwe kwa herufi kubwa',
  },
  number: {
    min: '${path} iwe kubwa au sawa na ${min}',
    max: '${path} iwe ndogo au sawa na ${max}',
    lessThan: '${path} iwe ndogo kuliko ${less}',
    moreThan: '${path} iwe kubwa kuliko ${more}',
    notEqual: '${path} isiwe sawa na ${notEqual}',
    positive: '${path} iwe namba chanya',
    negative: '${path} iwe namba hasi',
    integer: '${path} iwe namba kamili',
  },
  date: {
    min: '${path} iwe baada ya ${min}',
    max: '${path} iwe kabla ya ${max}',
  },
  boolean: {},
  object: {
    noUnknown: '${path} ina taarifa zisizotambulika',
  },
  array: {
    min: '${path} iwe na angalau ${min}',
    max: '${path} isizidi ${max}',
  },
};
