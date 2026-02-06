-- Fix Schwartz PVQ-21 question text to use correct portrait format
-- The original import used "How important is it to you..." framing which doesn't
-- match the PVQ's "like me" answer scale. The actual ESS PVQ-21 uses third-person
-- portrait descriptions where respondents rate "How much like you is this person?"

-- ipcrtiv (Self-Direction)
UPDATE questions SET text = 'Thinking up new ideas and being creative is important to this person. They like to do things in their own original way.' WHERE benchmark_question_id = 'schwartz_ipcrtiv';

-- impfree (Self-Direction)
UPDATE questions SET text = 'It is important to this person to make their own decisions about what they do. They like to be free and not depend on others.' WHERE benchmark_question_id = 'schwartz_impfree';

-- impdiff (Stimulation)
UPDATE questions SET text = 'This person likes surprises and is always looking for new things to do. They think it is important to do lots of different things in life.' WHERE benchmark_question_id = 'schwartz_impdiff';

-- ipadvnt (Stimulation)
UPDATE questions SET text = 'Looking for adventures and having an exciting life is important to this person. They want to take risks.' WHERE benchmark_question_id = 'schwartz_ipadvnt';

-- ipgdtim (Hedonism)
UPDATE questions SET text = 'Having a good time is important to this person. They like to spoil themselves.' WHERE benchmark_question_id = 'schwartz_ipgdtim';

-- impfun (Hedonism)
UPDATE questions SET text = 'This person seeks every chance to have fun. It is important to them to do things that give them pleasure.' WHERE benchmark_question_id = 'schwartz_impfun';

-- ipshabt (Achievement)
UPDATE questions SET text = 'It is important to this person to show their abilities. They want people to admire what they do.' WHERE benchmark_question_id = 'schwartz_ipshabt';

-- ipsuces (Achievement)
UPDATE questions SET text = 'Being very successful is important to this person. They hope people will recognise their achievements.' WHERE benchmark_question_id = 'schwartz_ipsuces';

-- imprich (Power)
UPDATE questions SET text = 'It is important to this person to be rich. They want to have a lot of money and expensive things.' WHERE benchmark_question_id = 'schwartz_imprich';

-- iprspot (Power)
UPDATE questions SET text = 'It is important to this person to get respect from others. They want people to do what they say.' WHERE benchmark_question_id = 'schwartz_iprspot';

-- impsafe (Security)
UPDATE questions SET text = 'It is important to this person to live in secure surroundings. They avoid anything that might endanger their safety.' WHERE benchmark_question_id = 'schwartz_impsafe';

-- ipstrgv (Security)
UPDATE questions SET text = 'It is important to this person that the government ensures their safety against all threats. They want the state to be strong so it can defend its citizens.' WHERE benchmark_question_id = 'schwartz_ipstrgv';

-- ipfrule (Conformity)
UPDATE questions SET text = 'This person believes that people should do what they are told. They think people should follow rules at all times, even when no one is watching.' WHERE benchmark_question_id = 'schwartz_ipfrule';

-- ipbhprp (Conformity)
UPDATE questions SET text = 'It is important to this person always to behave properly. They want to avoid doing anything people would say is wrong.' WHERE benchmark_question_id = 'schwartz_ipbhprp';

-- ipmodst (Tradition)
UPDATE questions SET text = 'It is important to this person to be humble and modest. They try not to draw attention to themselves.' WHERE benchmark_question_id = 'schwartz_ipmodst';

-- imptrad (Tradition)
UPDATE questions SET text = 'Tradition is important to this person. They try to follow the customs handed down by their religion or their family.' WHERE benchmark_question_id = 'schwartz_imptrad';

-- iphlppl (Benevolence)
UPDATE questions SET text = 'It is very important to this person to help the people around them. They want to care for their well-being.' WHERE benchmark_question_id = 'schwartz_iphlppl';

-- iplylfr (Benevolence)
UPDATE questions SET text = 'It is important to this person to be loyal to their friends. They want to devote themselves to people close to them.' WHERE benchmark_question_id = 'schwartz_iplylfr';

-- ipeqopt (Universalism)
UPDATE questions SET text = 'This person thinks it is important that every person in the world should be treated equally. They believe everyone should have equal opportunities in life.' WHERE benchmark_question_id = 'schwartz_ipeqopt';

-- ipudrst (Universalism)
UPDATE questions SET text = 'It is important to this person to listen to people who are different from them. Even when they disagree with someone, they still want to understand them.' WHERE benchmark_question_id = 'schwartz_ipudrst';

-- impenv (Universalism)
UPDATE questions SET text = 'This person strongly believes that people should care for nature. Looking after the environment is important to them.' WHERE benchmark_question_id = 'schwartz_impenv';
