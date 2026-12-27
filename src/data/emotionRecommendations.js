export const EMOTION_RECOMMENDATIONS = {
  joy: {
    lessonId: 'l1',
    lessonTitle: 'Naming Emotions',
    explanation:
      'This text carries tones of warmth, happiness, or encouragement. Noticing what went well helps positive moments stick.',
    lessonReason:
      'Naming specific shades like grateful, proud, or excited helps you savor what matters.',
    suggestedFeeling: 'Grateful',
    checkInEid: 'joy',
    recommendedActivity: 'Gratitude & Achievement Snapshot',
    activityDescription:
      'Write down one thing you accomplished or appreciated today in your private journal to celebrate the win.',
    strategies: [
      'Record positive experiences in your journal while the details feel fresh.',
      'Celebrate small achievements and notice the effort you put in.',
      'Share a kind note or thank-you with someone who supported you.',
    ],
  },
  sadness: {
    lessonId: 'l2',
    lessonTitle: 'Body Signals',
    explanation:
      'This text leans toward heaviness, loneliness, or disappointment. Sadness often asks us to slow down and seek gentle comfort.',
    lessonReason:
      'Sadness often shows up as low energy or chest heaviness — noticing body signals gently helps you care for yourself.',
    suggestedFeeling: 'Lonely',
    checkInEid: 'sadness',
    recommendedActivity: 'Reflective Journaling & Short Walk',
    activityDescription:
      'Take a gentle 5-minute walk or write freely in your journal, then consider reaching out to someone you trust.',
    strategies: [
      'Write out what feels heavy in your private journal without judging yourself.',
      'Take a short walk or stretch to gently shift your physical energy.',
      'Talk or send a short hello to a trusted friend, family member, or mentor.',
    ],
  },
  anger: {
    lessonId: 'l3',
    lessonTitle: 'Responding vs. Reacting',
    explanation:
      'This text reflects frustration or hurt around something that felt unfair or crossed a boundary.',
    lessonReason:
      'Anger carries useful boundary information. Practising the STOP pause helps you choose a calm response.',
    suggestedFeeling: 'Frustrated',
    checkInEid: 'anger',
    recommendedActivity: '1-Minute STOP Pause & Calming Reset',
    activityDescription:
      'Pause before replying, unclench your jaw and shoulders, and take three slow breaths before deciding your next step.',
    strategies: [
      'Pause before responding to a message or conversation while intensity is high.',
      'Try a calming activity — slow exhalations, cool water, or stepping outside.',
      'Ask what boundary or need felt disrespected so you can address it clearly later.',
    ],
  },
  fear: {
    lessonId: 'l2',
    lessonTitle: 'Body Signals',
    explanation:
      'This text suggests worry, nervousness, or uncertainty about what may happen next.',
    lessonReason:
      'Worry activates alert signals in the body. Grounding exercises help settle your nervous system so you can focus.',
    suggestedFeeling: 'Anxious',
    checkInEid: 'fear',
    recommendedActivity: 'Box Breathing & Small Study Goal',
    activityDescription:
      'Do one minute of 4-4-4-4 box breathing, then pick one small 10-minute task to rebuild calm momentum.',
    strategies: [
      'Practise slow breathing exercises (inhale 4 counts, exhale 6 counts).',
      'Break big worries into small, concrete study or daily goals you can start now.',
      'Add one positive reflection on what you have already prepared or handled.',
    ],
  },
  surprise: {
    lessonId: 'l3',
    lessonTitle: 'Responding vs. Reacting',
    explanation:
      'This text points to something unexpected or sudden that caught your attention.',
    lessonReason:
      'Surprise is a quick reset. A mindful pause helps you decide whether you feel curious, relieved, or unsettled.',
    suggestedFeeling: 'Curious',
    checkInEid: 'surprise',
    recommendedActivity: 'Known vs. Unknown Reflection',
    activityDescription:
      'Write down two things you know for sure right now and one calm next question to explore.',
    strategies: [
      'Take one steady breath before reacting to unexpected news or changes.',
      'Separate what has changed from what remains stable in your routine.',
      'Follow curiosity with one small question or check-in.',
    ],
  },
  disgust: {
    lessonId: 'l1',
    lessonTitle: 'Naming Emotions',
    explanation:
      'This text expresses strong discomfort or aversion toward something that clashes with your values.',
    lessonReason:
      'Putting a clear word on discomfort helps you clarify your personal boundaries.',
    suggestedFeeling: 'Uncomfortable',
    checkInEid: 'disgust',
    recommendedActivity: 'Boundary Check & Palate Reset',
    activityDescription:
      'Step away briefly, sip water or get fresh air, and name what boundary matters most to you here.',
    strategies: [
      'Step back physically or mentally to create breathing room.',
      'Name the personal value that feels important to protect.',
      'Reset your attention with a calming sensory break.',
    ],
  },
  neutral: {
    lessonId: 'l1',
    lessonTitle: 'Naming Emotions',
    explanation:
      'This text reads as steady, balanced, or matter-of-fact without strong emotional charge.',
    lessonReason:
      'Checking in during calm, steady moments strengthens emotional awareness for busier days.',
    suggestedFeeling: 'Content',
    checkInEid: 'joy',
    recommendedActivity: 'Daily Check-In & Goal Reflection',
    activityDescription:
      'Spend two minutes setting a calm intention for your day or reviewing one lesson quiz in Learn.',
    strategies: [
      'Keep up daily emotional check-ins to notice subtle mood shifts early.',
      'Reflect on one small personal or study goal you want to focus on today.',
      'Practise naming subtle feelings with the Feelings Wheel.',
    ],
  },
  uncertain: {
    lessonId: 'l1',
    lessonTitle: 'Naming Emotions',
    explanation:
      'Your note may hold a blend of feelings, so the AI estimate has lower certainty.',
    lessonReason:
      'When emotions feel mixed or subtle, exploring the Feelings Wheel can help pinpoint what fits best.',
    suggestedFeeling: 'Content',
    checkInEid: 'joy',
    recommendedActivity: 'Explore the Feelings Wheel',
    activityDescription:
      'Browse the 30 nuanced feeling words in the Feelings Wheel or do a guided Check-In to name what fits best.',
    strategies: [
      'Check whether more than one emotion is present at the same time.',
      'Notice physical clues in your shoulders, chest, or stomach.',
      'Pick whichever reflection feels most supportive right now.',
    ],
  },
};

export function getEmotionRecommendation(emotion, isUncertain = false) {
  if (isUncertain) {
    return EMOTION_RECOMMENDATIONS.uncertain;
  }
  return EMOTION_RECOMMENDATIONS[emotion] || EMOTION_RECOMMENDATIONS.uncertain;
}
