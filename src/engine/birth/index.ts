/** Nascimento (Fase 2): sorteio, efeitos ao longo da carreira, revelação dos traços e mudança; origens do fundador (Fase 9). */
export { birthAttributeBonus, birthPotentialBonus, birthScore, drawBirth, maxBirthRerolls } from './draw';
export {
  activeBirth,
  birthRaceProfile,
  birthTrainingFactor,
  charismaSponsorFactor,
  hasTrait,
  interiorWeighs,
  isDebutRound,
  livesInInterior,
  longRaceWeight,
  sponsorSatisfactionBonus,
  sponsorValueFactor,
  traitEffect,
} from './effects';
export { moveEventFor, relocate } from './move';
export {
  applyOrigin,
  isBirthOrigin,
  originContactsInterest,
  originEquipmentFactor,
  originMoveFactor,
  originProblems,
  originRule,
  originRules,
  originSeasonReputation,
  originSponsorTier,
  originSponsorValueFactor,
  originStartingReputation,
  originTrainingFactor,
  originWindowOpen,
  type OriginRule,
} from './origins';
export { revealTraits, revealTriggers, revealsLeftThisSeason, startPositionChange, type RevealContext } from './reveal';
