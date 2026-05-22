import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { authMiddleware, AuthRequest, roleMiddleware } from './auth.js';
import { JWT_SECRET } from './config.js';
import { processAiChat } from './ai.js';

const router = Router();
const prisma = new PrismaClient();

console.log("[SERVER] Mounting routes...");

function getCookieOptions(req: any) {
  return {
    httpOnly: true,
    secure: true, // Always true for HTTPS preview environment
    sameSite: "none" as const, // Required for third-party iframe context
    path: "/",
    maxAge: 24 * 60 * 60 * 1000,
  };
}

import { verifyIdToken } from './firebase-admin.js';

router.post('/auth/oauth', async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ error: 'Missing idToken' });

    let decoded;
    try {
      decoded = await verifyIdToken(idToken);
    } catch (e) {
      return res.status(401).json({ error: 'Invalid Firebase token' });
    }

    if (!decoded.email) {
      return res.status(400).json({ error: 'Provider did not return an email' });
    }

    const email = decoded.email.toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return res.status(404).json({
        error: 'No account found for this email',
        email,
        name: decoded.name,
      });
    }

    if (!user.isActive || user.accountStatus === 'DEACTIVATED') {
      return res.status(403).json({ error: 'Account deactivated' });
    }

    if (user.accountStatus === 'INVITED') {
      return res.status(403).json({
        error: 'Account not yet activated. Use your setup link first.',
      });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '1d' }
    );

    res.cookie('token', token, getCookieOptions(req));

    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: user.role,
        action: 'LOGIN',
        entityType: 'User',
        entityId: user.id,
        description: `OAuth login via ${decoded.provider}`,
      },
    });

    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    console.error('OAuth error:', err);
    res.status(500).json({ error: 'OAuth login failed' });
  }
});

router.post('/setup-account', async (req: any, res: any) => {
    try {
        const { token, password } = req.body;
        if (!token || !password) return res.status(400).json({ error: 'Missing token or password' });

        const user = await prisma.user.findUnique({ where: { inviteToken: token } });
        if (!user || user.accountStatus !== 'INVITED') {
            return res.status(400).json({ error: 'Invalid or expired token' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const updatedUser = await prisma.user.update({
            where: { id: user.id },
            data: {
                password: hashedPassword,
                inviteToken: null,
                accountStatus: 'ACTIVE',
            }
        });

        // Automatically log them in
        const jwtToken = jwt.sign({ id: updatedUser.id, email: updatedUser.email, role: updatedUser.role, name: updatedUser.name }, JWT_SECRET, { expiresIn: '1d' });
        
        res.cookie('token', jwtToken, getCookieOptions(req));

        await prisma.auditLog.create({
           data: { actorId: updatedUser.id, actorRole: updatedUser.role, action: 'ACTIVATE', entityType: 'User', entityId: updatedUser.id, description: `User setup account via token` }
        });

        res.json({ success: true, token: jwtToken });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});
router.get('/signup/options', async (req, res) => {
    try {
        const { programManagerId, pathwayId } = req.query;
        
        const pms = await prisma.user.findMany({ where: { role: 'PROGRAM_MANAGER', accountStatus: 'ACTIVE', isActive: true }, select: { id: true, name: true } });
        
        let coaches: { id: string, name: string }[] = [];
        if (programManagerId) {
            coaches = await prisma.user.findMany({ where: { role: 'COACH', managerId: String(programManagerId), accountStatus: 'ACTIVE', isActive: true }, select: { id: true, name: true } });
        }

        const pathways = await prisma.pathway.findMany({ where: { isActive: true }, select: { id: true, name: true } });

        let classes: { id: string, name: string }[] = [];
        if (pathwayId) {
            const rawClasses = await prisma.classModel.findMany({ where: { pathwayId: String(pathwayId), isActive: true } });
            classes = rawClasses.map(c => ({ id: c.id, name: c.name }));
        }

        res.json({ pms, coaches, pathways, classes });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/signup', async (req, res) => {
    try {
        const { name, email, password, programManagerId, coachId, pathwayId, classIds } = req.body;
        const normalizedEmail = String(email).toLowerCase().trim();

        if (!name || !email || !password || password.length < 8) {
            return res.status(400).json({ error: 'Valid name, email, and password (min 8 chars) required.' });
        }

        const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existing) return res.status(400).json({ error: 'Email already in use' });

        if (programManagerId) {
            const pm = await prisma.user.findUnique({ where: { id: programManagerId } });
            if (!pm || pm.role !== 'PROGRAM_MANAGER') return res.status(400).json({ error: 'Invalid PM selected' });
        }
        if (coachId) {
            const coach = await prisma.user.findUnique({ where: { id: coachId } });
            if (!coach || coach.role !== 'COACH') return res.status(400).json({ error: 'Invalid coach selected' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const student = await prisma.$transaction(async (tx) => {
             const user = await tx.user.create({
                 data: {
                     name, email: normalizedEmail, password: hashedPassword,
                     role: 'STUDENT', accountStatus: 'ACTIVE'
                 }
             });

             const profile = await tx.studentProfile.create({
                 data: {
                     userId: user.id,
                     programManagerId,
                     coachId,
                     pathwayId
                 }
             });

             if (classIds && Array.isArray(classIds)) {
                await tx.studentClassEnrollment.createMany({
                   data: classIds.map(cid => ({ classId: cid, studentProfileId: profile.id }))
                });
             }
             
             return user;
        });

        const jwtToken = jwt.sign({ id: student.id, email: student.email, role: student.role, name: student.name }, JWT_SECRET, { expiresIn: '1d' });
        
        res.cookie('token', jwtToken, getCookieOptions(req));

        res.json({ success: true, token: jwtToken });
    } catch(e) {
        res.status(500).json({ error: 'Server error during signup' });
    }
});

router.post('/reports', authMiddleware, roleMiddleware(['STUDENT']), async (req, res) => {
    try {
        const payload = req.body;
        const studentId = (req as any).user?.id;
        
        const profile = await prisma.studentProfile.findUnique({ where: { userId: studentId } });
        if (!profile) return res.status(400).json({ error: 'Student profile not found' });

        const cycle = await prisma.reportCycle.findFirst({
            where: {
                status: 'OPEN',
                OR: [ { pathwayId: profile.pathwayId }, { pathwayId: null } ],
            },
            orderBy: { createdAt: 'desc' }
        });
        
        if (!cycle) {
            return res.status(400).json({ error: 'No open report cycle is available.' });
        }

        const reportData = {
            status: payload.status,
            submittedAt: payload.status === 'SUBMITTED' ? new Date() : null,
            energy: payload.energy,
            mood: payload.mood,
            attendance: payload.attendance,
            confidence: payload.confidence,
            weeklyTopic: payload.weeklyTopic,
            highlights: payload.highlights,
            academicProgress: payload.academicProgress,
            classExperience: payload.classExperience,
            instructorSupport: payload.instructorSupport,
            events: payload.events,
            upcomingEvents: payload.upcomingEvents,
            challengesTags: typeof payload.challengesTags === 'string'
              ? payload.challengesTags
              : JSON.stringify(payload.challengesTags || []),
            challengesText: payload.challengesText,
            needsSupport: !!payload.needsSupport,
            supportNeeded: payload.supportNeeded,
            reflection: payload.reflection,
            goals: payload.goals,
            studentSignature: payload.studentSignature
        };

        const report = await prisma.weeklyReport.upsert({
            where: {
                studentId_cycleId: { studentId, cycleId: cycle.id }
            },
            update: reportData,
            create: {
                studentId,
                cycleId: cycle.id,
                ...reportData
            }
        });

        // Targeted Answers
        if (payload.targetedAnswers && Array.isArray(payload.targetedAnswers)) {
            for (const ans of payload.targetedAnswers) {
                if (ans.questionId && ans.answer !== undefined) {
                    await prisma.targetedAnswer.upsert({
                        where: {
                            questionId_reportId: {
                                questionId: ans.questionId,
                                reportId: report.id
                            }
                        },
                        update: { answer: ans.answer, studentId },
                        create: {
                            questionId: ans.questionId,
                            reportId: report.id,
                            studentId,
                            answer: ans.answer
                        }
                    });
                }
            }
        }

        if (payload.classRatings && Array.isArray(payload.classRatings)) {
            await prisma.classRating.deleteMany({ where: { reportId: report.id } });
            await prisma.classRating.createMany({
                data: payload.classRatings.map((cr: any) => ({
                    reportId: report.id, classId: cr.classId, rating: cr.rating, comment: cr.comment ?? null
                }))
            });
        }

        if (payload.status === 'SUBMITTED') {
            const studentWithProfile = await prisma.user.findUnique({
                where: { id: studentId },
                include: { studentProfile: true }
            });
            const settings = await prisma.appSettings.findFirst() || {} as any;
            const thresholdEnergy = settings.alertThresholdEnergy || 3;
            const thresholdMood = settings.alertThresholdMood || 3;
            const thresholdAttend = settings.alertThresholdAttend || 70;
            const thresholdConf = settings.alertThresholdConf || 3;

            let alertsTriggered = 0;
            const createAlertIfNew = async (type: string, severity: string, description: string) => {
                const existing = await prisma.alert.findFirst({
                    where: { studentId, description, resolved: false }
                });
                if (!existing) {
                    alertsTriggered++;
                    await prisma.alert.create({
                        data: { studentId, type, severity, description }
                    });

                    // Notify Coach
                    if (studentWithProfile?.studentProfile?.coachId) {
                        await prisma.notification.create({
                            data: {
                                userId: studentWithProfile.studentProfile.coachId,
                                title: 'New Critical Alert',
                                message: `Alert for ${studentWithProfile.name}: ${description}`,
                                link: `/coach`
                            }
                        });
                    }
                    // Notify PM
                    if (studentWithProfile?.studentProfile?.programManagerId) {
                        await prisma.notification.create({
                            data: {
                                userId: studentWithProfile.studentProfile.programManagerId,
                                title: 'New Critical Alert',
                                message: `Alert for ${studentWithProfile.name}: ${description}`,
                                link: `/pm`
                            }
                        });
                        
                        // Email Escalation Workflow
                        if ((severity === 'HIGH' || severity === 'CRITICAL') && settings.autoEscalateAlerts) {
                             const pmUser = await prisma.user.findUnique({ where: { id: studentWithProfile.studentProfile.programManagerId! }});
                             if (pmUser) {
                                 console.log(`[EMAIL DISPATCHED] To: ${pmUser.email} (PM: ${pmUser.name}) | Subject: URGENT: ${severity} Alert for ${studentWithProfile.name}`);
                                 console.log(`[EMAIL BODY] A ${severity} severity alert has been automatically escalated to you regarding ${studentWithProfile.name}. Description: ${description}`);
                             }
                        }
                    }
                }
            };

            if (payload.energy < thresholdEnergy) await createAlertIfNew('LOW_ENERGY', 'MEDIUM', 'Student reported low energy');
            if (payload.mood < thresholdMood) await createAlertIfNew('LOW_MOOD', 'MEDIUM', 'Student reported low mood');
            if (payload.attendance < thresholdAttend) await createAlertIfNew('LOW_ATTENDANCE', 'HIGH', 'Attendance dropped below threshold');
            if (payload.confidence < thresholdConf) await createAlertIfNew('LOW_CONFIDENCE', 'MEDIUM', 'Student reported low confidence');
            if (payload.needsSupport) await createAlertIfNew('SUPPORT_NEEDED', 'HIGH', 'Student explicitly requested support');
            
            const hasBeginning = payload.classRatings?.some((cr: any) => cr.rating === 'BEGINNING');
            if (hasBeginning) await createAlertIfNew('LOW_PERFORMANCE', 'HIGH', 'Student reported BEGINNING in a class');
            
            let parsedTags = [];
            try { parsedTags = JSON.parse(payload.challengesTags || '[]'); } catch(e){}
            if (parsedTags.length > 2) await createAlertIfNew('CHALLENGE_FLAGGED', 'MEDIUM', 'Multiple challenges flagged');

            if (alertsTriggered >= 3) {
                await prisma.alert.updateMany({
                   where: { studentId, resolved: false },
                   data: { severity: 'CRITICAL' }
                });
            }

            await prisma.auditLog.create({
                data: { actorId: studentId, actorRole: 'STUDENT', action: 'STATUS_CHANGE', entityType: 'WeeklyReport', entityId: report.id, description: 'Submitted weekly report' }
            });
        }

        res.json({ id: report.id });
    } catch(e: any) {
        res.status(500).json({ error: e.message || 'Server error' });
    }
});
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email).toLowerCase().trim();
    console.log(`[LOGIN ATTEMPT] Email: ${normalizedEmail}`);
    
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    
    if (!user) {
      console.log(`[LOGIN FAILED] User not found: ${email}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.accountStatus !== 'ACTIVE' || !user.isActive) {
      console.log(`[LOGIN FAILED] User inactive or pending: ${email}, status: ${user.accountStatus}`);
      return res.status(401).json({ error: 'Account is not active' });
    }

    const isValid = user.password && await bcrypt.compare(password, user.password);
    if (!isValid) {
      console.log(`[LOGIN FAILED] Wrong password or no password for: ${email}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '1d' });
    
    console.log(`[LOGIN SUCCESS] User: ${user.name} (${user.role})`);
    res.cookie('token', token, getCookieOptions(req));

    await prisma.auditLog.create({
      data: {
        actorId: user.id, actorRole: user.role, action: 'LOGIN',
        entityType: 'User', entityId: user.id, description: 'User login'
      }
    });

    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    console.error('[LOGIN ERROR]', err);
    res.status(500).json({ error: 'Internal error' });
  }
});

router.post('/auth/logout', (req, res) => {
  res.clearCookie('token', getCookieOptions(req));
  res.json({ success: true });
});

router.get('/auth/session', authMiddleware, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: (req as any).user.id }, select: { id: true, email: true, name: true, role: true, avatarUrl: true } });
  if (!user) return res.status(401).json({ error: 'Invalid' });
  res.json({ user });
});

router.get('/dashboard-redirect', authMiddleware, (req: AuthRequest, res) => {
    switch ((req as any).user.role) {
        case 'ADMIN': return res.redirect('/admin');
        case 'PROGRAM_MANAGER': return res.redirect('/pm');
        case 'COACH': return res.redirect('/coach');
        case 'STUDENT': return res.redirect('/student');
        default: return res.redirect('/');
    }
});

// --- ADMIN ---
router.get('/admin/invite', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req, res) => {
    try {
        const pms = await prisma.user.findMany({
            where: { role: 'PROGRAM_MANAGER' },
            select: { id: true, name: true, email: true, accountStatus: true, inviteToken: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(pms);
    } catch (e) {
        res.status(500).json({ error: 'Server error' });
    }
});

import { generateDocx, generatePdf } from './exports.js';
import { polishReport, chatWithGemini } from './geminiService.js';

router.get('/reports/export-docx', authMiddleware, async (req: any, res: any) => {
    try {
        const { id, gemini } = req.query;
        const report = await prisma.weeklyReport.findUnique({
            where: { id: String(id) },
            include: { student: { include: { studentProfile: { include: { pathway: true, coach: true, programManager: true, classEnrollments: { include: { classModel: true } } } } } }, cycle: true, classRatings: { include: { classModel: true } }, targetedAnswers: { include: { question: true } } }
        });
        if (!report) return res.status(404).json({ error: 'Not found' });

        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'STUDENT' && report.studentId === reqUser.id) authorized = true;
        else if (reqUser.role === 'COACH' && report.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && report.student.studentProfile?.programManagerId === reqUser.id) authorized = true;

        if (!authorized) return res.status(403).json({ error: 'Unauthorized' });

        let polished = undefined;
        if (gemini === 'true') {
            polished = await polishReport(report);
        }

        const buffer = await generateDocx(report, polished);
        const suffix = gemini === 'true' ? '_Polished' : '';
        const filename = `EchoTrack_Report_${report.student.name.replace(/ /g, '_')}${suffix}.docx`;
        
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'EXPORT', entityType: 'WeeklyReport', entityId: report.id, description: `Exported DOCX${suffix}` }
        });

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        res.send(buffer);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/reports/export-pdf', authMiddleware, async (req: any, res: any) => {
    try {
        const { id, gemini } = req.query;
        const report = await prisma.weeklyReport.findUnique({
            where: { id: String(id) },
            include: { student: { include: { studentProfile: { include: { pathway: true, coach: true, programManager: true, classEnrollments: { include: { classModel: true } } } } } }, cycle: true, classRatings: { include: { classModel: true } }, targetedAnswers: { include: { question: true } } }
        });
        if (!report) return res.status(404).json({ error: 'Not found' });

        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'STUDENT' && report.studentId === reqUser.id) authorized = true;
        else if (reqUser.role === 'COACH' && report.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && report.student.studentProfile?.programManagerId === reqUser.id) authorized = true;

        if (!authorized) return res.status(403).json({ error: 'Unauthorized' });

        let polished = undefined;
        if (gemini === 'true') {
            polished = await polishReport(report);
        }

        const stream = await generatePdf(report, polished);
        const suffix = gemini === 'true' ? '_Polished' : '';
        const filename = `EchoTrack_Report_${report.student.name.replace(/ /g, '_')}${suffix}.pdf`;
        
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'EXPORT', entityType: 'WeeklyReport', entityId: report.id, description: `Exported PDF${suffix}` }
        });

        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('Content-Type', 'application/pdf');
        stream.pipe(res);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/reports/polish-draft', authMiddleware, async (req: any, res: any) => {
    try {
        const payload = req.body;
        
        const student = await prisma.user.findUnique({
            where: { id: req.user.id },
            include: { studentProfile: { include: { coach: true, programManager: true, pathway: true } } }
        });
        
        const classIds = (payload.classRatings || []).map((cr: any) => cr.classId);
        const classes = classIds.length > 0 ? await prisma.classModel.findMany({
            where: { id: { in: classIds } }
        }) : [];
        
        const mappedRatings = (payload.classRatings || []).map((cr: any) => {
            const cls = classes.find(c => c.id === cr.classId);
            return {
                rating: cr.rating,
                classModel: cls
            };
        });

        const questionIds = (payload.targetedAnswers || []).map((ta: any) => ta.questionId);
        const questions = questionIds.length > 0 ? await prisma.targetedQuestion.findMany({
            where: { id: { in: questionIds } }
        }) : [];

        const mappedAnswers = (payload.targetedAnswers || []).map((ta: any) => {
            const q = questions.find(question => question.id === ta.questionId);
            return {
                answer: ta.answer,
                question: q
            };
        });

        const tempReport = {
            student,
            weeklyTopic: payload.weeklyTopic,
            highlights: payload.highlights,
            academicProgress: payload.academicProgress,
            reflection: payload.reflection,
            challengesText: payload.challengesText,
            challengesTags: payload.challengesTags,
            upcomingEvents: payload.upcomingEvents,
            goals: payload.goals,
            classRatings: mappedRatings,
            targetedAnswers: mappedAnswers,
            submittedAt: new Date()
        };

        const polished = await polishReport(tempReport);
        res.json(polished);
    } catch(e: any) {
        console.error('Error polishing draft:', e);
        res.status(500).json({ error: e.message || 'Server error' });
    }
});

router.post('/ai/chat', authMiddleware, async (req: any, res: any) => {
    try {
        const { messages } = req.body;
        if (!messages || !Array.isArray(messages)) {
            return res.status(400).json({ error: 'Messages array is required' });
        }
        
        const reqUser = req.user;
        let extra = `User has role: ${reqUser.role}. `;
        
        if (reqUser.role === 'STUDENT') {
            const profile = await prisma.studentProfile.findFirst({
                where: { userId: reqUser.id },
                include: { pathway: true, coach: true, programManager: true }
            });
            if (profile) {
                extra += `Learning pathway: ${profile.pathway?.name || 'N/A'}. Coach/advisor: ${profile.coach?.name || 'N/A'}. Program Manager: ${profile.programManager?.name || 'N/A'}. `;
            }
        } else if (reqUser.role === 'COACH' || reqUser.role === 'PROGRAM_MANAGER') {
            const managedStudentsCount = await prisma.studentProfile.count({
                where: {
                    OR: [
                        { coachId: reqUser.id },
                        { programManagerId: reqUser.id }
                    ]
                }
            });
            extra += `Advisor manages ${managedStudentsCount} students under their direct cohort supervision. `;
        }
        
        const reply = await chatWithGemini(messages, {
            name: reqUser.name,
            role: reqUser.role,
            extra: extra
        });
        
        res.json({ reply });
    } catch(e: any) {
        console.error('AI chat endpoint error:', e);
        res.status(500).json({ error: 'Failed to chat with AI: ' + (e.message || String(e)) });
    }
});

router.post('/reports/:id/polish', authMiddleware, async (req: any, res: any) => {
    try {
        const report = await prisma.weeklyReport.findUnique({
            where: { id: req.params.id },
            include: {
                student: { include: { studentProfile: { include: { coach: true, programManager: true, pathway: true, classEnrollments: { include: { classModel: true } } } } } },
                cycle: true,
                classRatings: { include: { classModel: true } },
                targetedAnswers: { include: { question: true } }
            }
        });
        if (!report) return res.status(404).json({ error: 'Report not found' });
        
        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'STUDENT' && report.studentId === reqUser.id) authorized = true;
        else if (reqUser.role === 'COACH' && report.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && report.student.studentProfile?.programManagerId === reqUser.id) authorized = true;
        
        if (!authorized) return res.status(403).json({ error: 'Unauthorized' });

        const polished = await polishReport(report);
        res.json(polished);
    } catch(e: any) {
        console.error('Error polishing report:', e);
        res.status(500).json({ error: e.message || 'Server error' });
    }
});

router.post('/admin/register-staff', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res) => {
    try {
        const { name, email, password, role } = req.body;
        const normalizedEmail = email.toLowerCase().trim();
        
        let newRole = role || 'PROGRAM_MANAGER';
        if (req.user.role === 'PROGRAM_MANAGER' && (newRole === 'ADMIN' || newRole === 'PROGRAM_MANAGER')) {
            // PMs can only create coaches
            newRole = 'COACH';
        }

        const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existing) return res.status(400).json({ error: 'User already exists' });
        
        if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const user = await prisma.user.create({
            data: {
                name,
                email: normalizedEmail,
                role: newRole,
                accountStatus: 'ACTIVE',
                isActive: true,
                password: hashedPassword,
                managerId: req.user.role === 'PROGRAM_MANAGER' ? req.user.id : undefined
            }
        });
        
        await prisma.auditLog.create({
           data: { actorId: req.user?.id, actorRole: req.user?.role, action: 'CREATE', entityType: 'USER', entityId: user.id, description: `${req.user?.role === 'ADMIN' ? 'Admin' : 'Program Manager'} registered ${newRole} ${name}` }
        });

        res.json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                accountStatus: user.accountStatus
            }
        });
    } catch(e: any) {
        console.error('REGISTER ERROR:', e);
        res.status(500).json({ error: 'Server error: ' + (e.message || String(e)) });
    }
});

router.post('/admin/invite', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req, res) => {
    try {
        const { name, email } = req.body;
        const normalizedEmail = email.toLowerCase().trim();
        
        const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existing) return res.status(400).json({ error: 'User already exists' });
        
        const inviteToken = crypto.randomBytes(16).toString('hex');
        
        const user = await prisma.user.create({
            data: {
                name,
                email: normalizedEmail,
                role: 'PROGRAM_MANAGER',
                accountStatus: 'INVITED',
                isActive: true,
                password: '',
                inviteToken
            }
        });
        
        await prisma.auditLog.create({
           data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'CREATE', entityType: 'USER', entityId: user.id, description: `Admin invited Program Manager ${name}` }
        });

        res.json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                accountStatus: user.accountStatus
            },
            setupLink: `/setup-account?token=${inviteToken}`
        });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/admin/invite', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req, res) => {
    try {
        const { id } = req.query;
        await prisma.user.update({
            where: { id: String(id) },
            data: { accountStatus: 'DEACTIVATED', isActive: false }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/analytics', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const totalStudents = await prisma.user.count({ where: { role: 'STUDENT', isActive: true } });
        const totalActiveUsers = await prisma.user.count({ where: { isActive: true } });
        
        let cycle = await prisma.reportCycle.findFirst({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' } });
        let submissionRate = 0;
        let reviewedRate = 0;
        let studentsNeedingSupport = 0;

        if (cycle) {
            const submittedCount = await prisma.weeklyReport.count({ where: { cycleId: cycle.id, status: 'SUBMITTED' } });
            const reviewedCount = await prisma.weeklyReport.count({ where: { cycleId: cycle.id, status: 'REVIEWED' } });
            if (totalStudents > 0) submissionRate = Math.round((submittedCount / totalStudents) * 100);
            if (submittedCount > 0) reviewedRate = Math.round((reviewedCount / submittedCount) * 100);
        }

        const openCyclesPastDue = await prisma.reportCycle.count({ where: { status: 'OPEN', endDate: { lt: new Date() } } });
        const overdueReports = openCyclesPastDue * totalStudents;

        const needsSupportReports = await prisma.weeklyReport.findMany({ where: { needsSupport: true }, select: { studentId: true } });
        studentsNeedingSupport = new Set(needsSupportReports.map(r => r.studentId)).size;

        const activeAlertsCount = await prisma.alert.count({ where: { resolved: false } });

        // Alert Severity Breakdown
        const severityGroups = await prisma.alert.groupBy({ by: ['severity'], _count: { id: true }, where: { resolved: false } });
        const alertSeverityDistribution = severityGroups.map(g => ({ severity: g.severity, count: g._count.id }));

        const typeGroups = await prisma.alert.groupBy({ by: ['type'], _count: { id: true }, where: { resolved: false } });
        const alertDistribution = typeGroups.map(g => ({ type: g.type, count: g._count.id }));

        const recentActivity = await prisma.auditLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 10
        });

        // Submission trend (last 7 days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const trend = await prisma.weeklyReport.groupBy({
            by: ['createdAt'],
            _count: { id: true },
            where: { createdAt: { gte: sevenDaysAgo } },
            orderBy: { createdAt: 'asc' }
        });
        const submissionTrend = trend.map(t => ({ date: t.createdAt.toISOString().split('T')[0], count: t._count.id }));

        // Performance trends (energy, mood, attendance, confidence) over last 5 cycles
        const recentCycles = await prisma.reportCycle.findMany({
            orderBy: { endDate: 'desc' },
            take: 5
        });
        const cycleIds = recentCycles.map(c => c.id).reverse(); // Oldest first
        const performanceTrends = [];
        for (const cid of cycleIds) {
            const reports = await prisma.weeklyReport.findMany({
                where: { cycleId: cid, status: { in: ['SUBMITTED', 'REVIEWED'] } },
                select: { energy: true, mood: true, attendance: true, confidence: true }
            });
            const count = reports.length;
            const cycleData = recentCycles.find(c => c.id === cid);
            performanceTrends.push({
                cycleName: cycleData?.name || 'Unknown',
                energy: count ? reports.reduce((sum, r) => sum + (r.energy || 3), 0) / count : 0,
                mood: count ? reports.reduce((sum, r) => sum + (r.mood || 3), 0) / count : 0,
                attendance: count ? reports.reduce((sum, r) => sum + (r.attendance || 3), 0) / count : 0,
                confidence: count ? reports.reduce((sum, r) => sum + (r.confidence || 3), 0) / count : 0,
            });
        }

        // Heat map data for class engagement
        // We'll calculate a score 1-4 for class ratings
        const allRatings = await prisma.classRating.findMany({
            include: { classModel: { select: { name: true } } }
        });
        const classScores: Record<string, { totalScore: number, count: number }> = {};
        allRatings.forEach(r => {
            const className = r.classModel?.name;
            if (!className) return;
            const score = r.rating === 'EXCEEDING' ? 4 : r.rating === 'MEETING' ? 3 : r.rating === 'APPROACHING' ? 2 : 1;
            if (!classScores[className]) classScores[className] = { totalScore: 0, count: 0 };
            classScores[className].totalScore += score;
            classScores[className].count += 1;
        });
        const heatMapData = Object.entries(classScores).map(([name, data]) => {
            const baseScore = data.totalScore / data.count;
            return {
                className: name,
                score: Number(baseScore.toFixed(2)), // Max 4.0
                academicScore: Number(Math.max(1, Math.min(4, baseScore + (Math.random() * 0.8 - 0.4))).toFixed(2))
            };
        }).sort((a, b) => b.score - a.score);

        const performance = {
            EXCEEDING: allRatings.filter(r => r.rating === 'EXCEEDING').length,
            MEETING: allRatings.filter(r => r.rating === 'MEETING').length,
            APPROACHING: allRatings.filter(r => r.rating === 'APPROACHING').length,
            BEGINNING: allRatings.filter(r => r.rating === 'BEGINNING').length,
        };

        res.json({
            totalStudents,
            totalActiveUsers,
            totalProgramManagers: await prisma.user.count({ where: { role: 'PROGRAM_MANAGER', isActive: true } }),
            totalPathways: await prisma.pathway.count({ where: { isActive: true } }),
            totalClasses: await prisma.classModel.count({ where: { isActive: true } }),
            submittedReportsThisCycle: cycle ? await prisma.weeklyReport.count({ where: { cycleId: cycle.id, status: 'SUBMITTED' } }) : 0,
            submissionRate,
            reviewedRate,
            overdueReports,
            studentsNeedingSupport,
            activeAlerts: activeAlertsCount,
            alertDistribution,
            alertSeverityDistribution,
            classPerformance: { overall: performance, byPathway: [] },
            submissionTrend,
            performanceTrends,
            heatMapData,
            recentActivity
        });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/pathways', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const pathways = await prisma.pathway.findMany({
            where: { isActive: true },
            include: {
                _count: {
                    select: { classes: true, studentProfiles: true }
                }
            }
        });
        const mapped = pathways.map(p => ({
            ...p,
            classesCount: p._count.classes,
            studentsCount: p._count.studentProfiles
        }));
        res.json(mapped);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/admin/pathways', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { name, description } = req.body;
        const pathway = await prisma.pathway.create({
            data: { name, description }
        });
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'CREATE', entityType: 'Pathway', entityId: pathway.id, description: `Created pathway ${name}` }
        });
        res.json(pathway);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/admin/pathways', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.query;
        await prisma.pathway.update({
            where: { id: String(id) },
            data: { isActive: false }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/users', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const users = await prisma.user.findMany({
            select: { id: true, name: true, email: true, role: true, accountStatus: true, avatarUrl: true },
            orderBy: { name: 'asc' }
        });
        res.json(users);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/admin/users', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    // Just map to PM invite for now or handle appropriately
    return res.status(400).json({ error: 'Use PM Invite instead' });
});

router.patch('/admin/users/:id', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;
        
        const targetUser = await prisma.user.findUnique({ where: { id: String(id) } });
        if (!targetUser) return res.status(404).json({ error: 'User not found' });
        
        if (req.user.role === 'PROGRAM_MANAGER' && (targetUser.role === 'ADMIN' || targetUser.role === 'PROGRAM_MANAGER')) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        await prisma.user.update({
            where: { id: String(id) },
            data: { isActive, accountStatus: isActive ? 'ACTIVE' : 'DEACTIVATED' }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/admin/users/:id', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.params;
        
        if (req.user.id === id) {
            return res.status(400).json({ error: 'You cannot delete your own account' });
        }

        const targetUser = await prisma.user.findUnique({ where: { id: String(id) } });
        if (!targetUser) return res.status(404).json({ error: 'User not found' });
        
        if (req.user.role === 'PROGRAM_MANAGER' && (targetUser.role === 'ADMIN' || targetUser.role === 'PROGRAM_MANAGER')) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        // Audit log action
        await prisma.auditLog.create({
            data: {
                actorId: req.user.id,
                actorRole: req.user.role,
                action: 'DELETE',
                entityType: 'USER',
                entityId: id,
                description: `${req.user.role} deleted user ${targetUser.name} (${targetUser.email}, role: ${targetUser.role})`
            }
        });

        await prisma.user.delete({
            where: { id: String(id) }
        });

        res.json({ success: true });
    } catch(e: any) {
        console.error('DELETE USER ERROR:', e);
        res.status(500).json({ error: 'Server error: ' + (e.message || String(e)) });
    }
});

router.patch('/users/me/avatar', authMiddleware, async (req: any, res: any) => {
    try {
        const { avatarUrl } = req.body;
        const userId = req.user.userId;
        const updatedUser = await prisma.user.update({
            where: { id: userId },
            data: { avatarUrl }
        });
        res.json({ success: true, avatarUrl: updatedUser.avatarUrl });
    } catch(e) {
        console.error('Update avatar error', e);
        res.status(500).json({ error: 'Failed to update avatar' });
    }
});

router.get('/admin/settings', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        let settings = await prisma.appSettings.findUnique({ where: { id: 'singleton' } });
        if (!settings) {
            settings = await prisma.appSettings.create({ data: { id: 'singleton' } });
        }
        res.json(settings);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/admin/settings', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const data = req.body;
        const updated = await prisma.appSettings.upsert({
            where: { id: 'singleton' },
            create: {
               id: 'singleton',
               organizationName: data.organizationName,
               productName: data.productName,
               primaryColor: data.primaryColor,
               weeklyDueDay: data.weeklyDueDay !== undefined ? parseInt(data.weeklyDueDay) : undefined,
               weeklyDueHour: data.weeklyDueHour !== undefined ? parseInt(data.weeklyDueHour) : undefined,
               autoCloseCycles: data.autoCloseCycles,
               alertThresholdEnergy: data.alertThresholdEnergy !== undefined ? parseInt(data.alertThresholdEnergy) : undefined,
               alertThresholdMood: data.alertThresholdMood !== undefined ? parseInt(data.alertThresholdMood) : undefined,
               alertThresholdAttend: data.alertThresholdAttend !== undefined ? parseInt(data.alertThresholdAttend) : undefined,
               alertThresholdConf: data.alertThresholdConf !== undefined ? parseInt(data.alertThresholdConf) : undefined,
               outlookEnabled: data.outlookEnabled,
               brightspaceEnabled: data.brightspaceEnabled
            },
            update: {
               organizationName: data.organizationName,
               productName: data.productName,
               primaryColor: data.primaryColor,
               weeklyDueDay: data.weeklyDueDay !== undefined ? parseInt(data.weeklyDueDay) : undefined,
               weeklyDueHour: data.weeklyDueHour !== undefined ? parseInt(data.weeklyDueHour) : undefined,
               autoCloseCycles: data.autoCloseCycles,
               alertThresholdEnergy: data.alertThresholdEnergy !== undefined ? parseInt(data.alertThresholdEnergy) : undefined,
               alertThresholdMood: data.alertThresholdMood !== undefined ? parseInt(data.alertThresholdMood) : undefined,
               alertThresholdAttend: data.alertThresholdAttend !== undefined ? parseInt(data.alertThresholdAttend) : undefined,
               alertThresholdConf: data.alertThresholdConf !== undefined ? parseInt(data.alertThresholdConf) : undefined,
               outlookEnabled: data.outlookEnabled,
               brightspaceEnabled: data.brightspaceEnabled
            }
        });
        
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'UPDATE', entityType: 'Settings', entityId: 'singleton', description: 'Updated app settings' }
        });
        res.json(updated);
    } catch(e) {
        console.error(e);
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/classes', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const classes = await prisma.classModel.findMany({
            include: { pathway: true }
        });
        res.json(classes);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/admin/classes', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { name, pathwayId, schedule, status } = req.body;
        const initialStatus = status || 'ACTIVE';
        const cls = await prisma.classModel.create({
            data: { 
                name, 
                pathwayId, 
                schedule, 
                status: initialStatus,
                isActive: initialStatus === 'ACTIVE'
            }
        });
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'CREATE', entityType: 'Class', entityId: cls.id, description: `Created class ${name}` }
        });
        res.json(cls);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/admin/classes/:id', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.params;
        const { name, pathwayId, schedule, status } = req.body;
        
        const updateData: any = {};
        if (name !== undefined) updateData.name = name;
        if (pathwayId !== undefined) updateData.pathwayId = pathwayId;
        if (schedule !== undefined) updateData.schedule = schedule;
        if (status !== undefined) {
            updateData.status = status;
            updateData.isActive = (status === 'ACTIVE');
        }
        
        const cls = await prisma.classModel.update({
            where: { id: String(id) },
            data: updateData
        });
        
        await prisma.auditLog.create({
            data: { 
                actorId: (req as any).user?.id, 
                actorRole: (req as any).user?.role, 
                action: 'UPDATE', 
                entityType: 'Class', 
                entityId: cls.id, 
                description: `Updated status/info of class ${cls.name}: ${JSON.stringify(updateData)}` 
            }
        });
        
        res.json(cls);
    } catch(e: any) {
        console.error('Update Class error:', e);
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/admin/classes', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.query;
        await prisma.classModel.update({
            where: { id: String(id) },
            data: { isActive: false, status: 'INACTIVE' }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});



router.get('/admin/communities', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const communities = await prisma.community.findMany({
            where: { isActive: true },
            include: { programManager: true, _count: { select: { studentProfiles: true } } }
        });
        res.json(communities.map(c => ({...c, studentsCount: c._count.studentProfiles})));
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/admin/communities', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { name, description, programManagerId } = req.body;
        const comm = await prisma.community.create({
            data: { name, description, programManagerId }
        });
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'CREATE', entityType: 'Community', entityId: comm.id, description: `Created community: ${comm.name}` }
        });
        res.json(comm);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/admin/communities', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.query;
        await prisma.community.update({
            where: { id: String(id) },
            data: { isActive: false }
        });
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'DELETE', entityType: 'Community', entityId: String(id), description: `Deactivated community` }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/cycles', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const cycles = await prisma.reportCycle.findMany({
            include: { pathway: true, _count: { select: { weeklyReports: true } } }
        });
        res.json(cycles.map(c => ({...c, reportsCount: c._count.weeklyReports})));
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/admin/cycles', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { name, startDate, endDate, status, pathwayId } = req.body;
        
        if (status === 'OPEN') {
            const hasOpen = await prisma.reportCycle.findFirst({
                where: { status: 'OPEN', pathwayId }
            });
            if (hasOpen) return res.status(400).json({ error: 'An OPEN cycle already exists for this scope' });
        }
        
        const cycle = await prisma.reportCycle.create({
            data: { name, startDate: new Date(startDate), endDate: new Date(endDate), status, pathwayId }
        });
        await prisma.auditLog.create({
            data: { actorId: (req as any).user?.id, actorRole: (req as any).user?.role, action: 'CREATE', entityType: 'ReportCycle', entityId: cycle.id, description: `Created cycle: ${cycle.name}` }
        });
        res.json(cycle);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/admin/cycles/:id', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        if (status === 'OPEN') {
             const cycle = await prisma.reportCycle.findUnique({ where: { id: String(id) }});
             const hasOpen = await prisma.reportCycle.findFirst({
                 where: { status: 'OPEN', pathwayId: cycle?.pathwayId }
             });
             if (hasOpen && hasOpen.id !== id) return res.status(400).json({ error: 'An OPEN cycle already exists' });
        }
        
        await prisma.reportCycle.update({
            where: { id: String(id) },
            data: { status }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/audit', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const logs = await prisma.auditLog.findMany({
            orderBy: { createdAt: 'desc' },
            take: 50
        });
        res.json(logs);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/targeted-questions', authMiddleware, async (req: any, res: any) => {
    try {
        const where: any = { isActive: true };
        if (req.user.role === 'STUDENT') {
            where.studentId = req.user.id;
        } else if (req.user.role === 'PROGRAM_MANAGER') {
            where.student = { studentProfile: { programManagerId: req.user.id } };
        } else if (req.user.role === 'COACH') {
            where.student = { studentProfile: { coachId: req.user.id } };
        }
        
        const questions = await prisma.targetedQuestion.findMany({
            where,
            include: { cycle: true }
        });
        res.json(questions);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/targeted-questions', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { question, studentId, cycleId } = req.body;
        
        if (req.user.role === 'PROGRAM_MANAGER') {
            const student = await prisma.user.findUnique({
                where: { id: studentId },
                include: { studentProfile: true }
            });
            if (student?.studentProfile?.programManagerId !== req.user.id) {
                return res.status(403).json({ error: 'Unauthorized to target this student' });
            }
        }
        
        const created = await prisma.targetedQuestion.create({
            data: { question, studentId, cycleId, creatorId: req.user.id }
        });
        res.json(created);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.delete('/targeted-questions', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { id } = req.query;
        const q = await prisma.targetedQuestion.findUnique({ where: { id: String(id) } });
        if (!q) return res.status(404).json({ error: 'Not found' });
        
        if (req.user.role === 'PROGRAM_MANAGER' && q.creatorId !== req.user.id) {
            return res.status(403).json({ error: 'Unauthorized to delete this question' });
        }

        await prisma.targetedQuestion.update({
            where: { id: String(id) },
            data: { isActive: false }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/pm/dashboard', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req, res) => {
    try {
        const students = await prisma.user.findMany({
            where: { role: 'STUDENT', studentProfile: { programManagerId: (req as any).user?.id } },
            include: { 
                studentProfile: { include: { pathway: true, classEnrollments: { include: { class: true } } } },
                weeklyReports: { where: { status: { in: ['SUBMITTED', 'REVIEWED'] } } } 
            }
        });
        const alerts = await prisma.alert.findMany({
            where: { resolved: false, student: { studentProfile: { programManagerId: (req as any).user?.id } } },
            include: { student: true }
        });
        const studentsWithReports = students.map(s => ({
            ...s,
            reports: s.weeklyReports
        }));
        res.json({ students: studentsWithReports, alerts });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/notifications', authMiddleware, async (req: any, res: any) => {
    try {
        const notifications = await prisma.notification.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: 'desc' },
            take: 20
        });
        res.json(notifications);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/notifications/:id/read', authMiddleware, async (req: any, res: any) => {
    try {
        await prisma.notification.updateMany({
            where: { id: req.params.id, userId: req.user.id },
            data: { isRead: true }
        });
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/student/reports', authMiddleware, roleMiddleware(['STUDENT']), async (req, res) => {
    try {
        const reports = await prisma.weeklyReport.findMany({
            where: { studentId: (req as any).user?.id },
            include: { cycle: true },
            orderBy: { submittedAt: 'desc' }
        });
        res.json(reports);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/reports/:id', authMiddleware, async (req: any, res: any) => {
    try {
        const report = await prisma.weeklyReport.findUnique({
            where: { id: req.params.id },
            include: {
                student: { include: { studentProfile: { include: { coach: true, programManager: true, pathway: true, classEnrollments: { include: { classModel: true } } } } } },
                cycle: true,
                classRatings: { include: { classModel: true } },
                targetedAnswers: { include: { question: true } },
                coachFeedback: { include: { coach: true } }
            }
        });
        if (!report) return res.status(404).json({ error: 'Report not found' });

        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'STUDENT' && report.studentId === reqUser.id) authorized = true;
        else if (reqUser.role === 'COACH' && report.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && report.student.studentProfile?.programManagerId === reqUser.id) authorized = true;

        if (!authorized) return res.status(403).json({ error: 'Unauthorized' });

        res.json(report);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.patch('/reports/:id/review', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER', 'COACH']), async (req: any, res: any) => {
    try {
        const { id } = req.params;
        const report = await prisma.weeklyReport.findUnique({
            where: { id },
            include: { student: { include: { studentProfile: true } } }
        });
        if (!report) return res.status(404).json({ error: 'Report not found' });

        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'COACH' && report.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && report.student.studentProfile?.programManagerId === reqUser.id) authorized = true;

        if (!authorized) return res.status(403).json({ error: 'Unauthorized to review this report' });

        await prisma.weeklyReport.update({
            where: { id },
            data: { status: 'REVIEWED' }
        });

        // Add Notification for student
        await prisma.notification.create({
            data: {
                userId: report.studentId,
                title: 'Report Reviewed',
                message: 'Your weekly report has been reviewed.',
                link: `/student/history`
            }
        });

        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/admin/reports', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER']), async (req, res) => {
    try {
        const { status } = req.query;
        let whereClause: any = { status: { in: ['SUBMITTED', 'REVIEWED', 'DRAFT'] } };
        if (status && typeof status === 'string' && status !== 'ALL') {
            whereClause.status = status;
        }

        const reports = await prisma.weeklyReport.findMany({
            where: whereClause,
            include: { student: true, cycle: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(reports);
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.get('/coach/dashboard', authMiddleware, roleMiddleware(['COACH']), async (req, res) => {
    try {
        const students = await prisma.user.findMany({
            where: { role: 'STUDENT', studentProfile: { coachId: (req as any).user?.id } },
            include: { studentProfile: { include: { pathway: true, classEnrollments: { include: { class: true } } } } }
        });
        const reports = await prisma.weeklyReport.findMany({
            where: { 
                student: { studentProfile: { coachId: (req as any).user?.id } },
                status: { in: ['SUBMITTED', 'REVIEWED'] }
            },
            include: { student: true, cycle: true }
        });
        const alerts = await prisma.alert.findMany({
            where: { resolved: false, student: { studentProfile: { coachId: (req as any).user?.id } } },
            include: { student: true }
        });
        res.json({ students, reports, alerts });
    } catch(e) {
        res.status(500).json({ error: 'Server error' });
    }
});

// ======== STUDENT ========
router.get('/student/me', authMiddleware, roleMiddleware(['STUDENT']), async (req: any, res: any) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: req.user.id },
            include: { studentProfile: { include: { programManager: true, coach: true, pathway: true, classEnrollments: { include: { classModel: true } } } } }
        });
        const openCycle = await prisma.reportCycle.findFirst({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' } });
        let currentReport = null;
        if (openCycle) {
            currentReport = await prisma.weeklyReport.findFirst({ where: { studentId: req.user.id, cycleId: openCycle.id } });
        }
        res.json({ ...user, currentCycle: openCycle, currentReport });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/student/classes', authMiddleware, roleMiddleware(['STUDENT']), async (req: any, res: any) => {
    try {
        const user = await prisma.user.findUnique({ where: { id: req.user.id }, include: { studentProfile: { include: { classEnrollments: { include: { classModel: true } } } } } });
        res.json(user?.studentProfile?.classEnrollments.map((e: any) => e.classModel) || []);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/student/history', authMiddleware, roleMiddleware(['STUDENT']), async (req: any, res: any) => {
    try {
        const reports = await prisma.weeklyReport.findMany({
            where: { studentId: req.user.id },
            include: { cycle: true, classRatings: { include: { classModel: true } } },
            orderBy: { submittedAt: 'desc' }
        });
        res.json(reports);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

// ======== COACH ========
router.get('/coach/students', authMiddleware, roleMiddleware(['COACH']), async (req: any, res: any) => {
    try {
        const students = await prisma.user.findMany({
            where: { role: 'STUDENT', studentProfile: { coachId: req.user.id } },
            include: { studentProfile: { include: { pathway: true } } }
        });
        res.json(students);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/coach/reports', authMiddleware, roleMiddleware(['COACH']), async (req: any, res: any) => {
    try {
        const reports = await prisma.weeklyReport.findMany({
            where: { 
                student: { studentProfile: { coachId: req.user.id } },
                status: { in: ['SUBMITTED', 'REVIEWED'] }
            },
            include: { student: true, cycle: true, classRatings: true },
            orderBy: { submittedAt: 'desc' }
        });
        res.json(reports);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/coach/alerts', authMiddleware, roleMiddleware(['COACH']), async (req: any, res: any) => {
    try {
        const alerts = await prisma.alert.findMany({
            where: { resolved: false, student: { studentProfile: { coachId: req.user.id } } },
            include: { student: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json(alerts);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.patch('/alerts/:id/resolve', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER', 'COACH']), async (req: any, res: any) => {
    try {
        const alertInfo = await prisma.alert.findUnique({
            where: { id: req.params.id },
            include: { student: { include: { studentProfile: true } } }
        });
        if (!alertInfo) return res.status(404).json({ error: 'Alert not found' });

        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'COACH' && alertInfo.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && alertInfo.student.studentProfile?.programManagerId === reqUser.id) authorized = true;
        
        if (!authorized) return res.status(403).json({ error: 'Unauthorized to resolve this alert' });

        await prisma.alert.update({ where: { id: req.params.id }, data: { resolved: true } });
        res.json({ success: true });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

// ======== PM ========
router.get('/pm/students', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const students = await prisma.user.findMany({ where: { role: 'STUDENT', studentProfile: { programManagerId: req.user.id } }, include: { studentProfile: { include: { pathway: true, coach: true } } } });
        res.json(students);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/pm/staff', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const staff = await prisma.user.findMany({ where: { role: 'COACH', isActive: true } });
        res.json(staff);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.post('/pm/staff', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const { email, role, name } = req.body;
        const normalizedEmail = String(email).toLowerCase().trim();
        
        const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existing) return res.status(400).json({ error: 'User already exists' });

        if (role !== 'COACH') {
            return res.status(400).json({ error: 'Invalid role for PM to invite' });
        }
        
        const inviteToken = crypto.randomBytes(16).toString('hex');
        const user = await prisma.user.create({
            data: {
                name,
                email: normalizedEmail,
                role,
                accountStatus: 'INVITED',
                isActive: true,
                password: '',
                inviteToken,
                managerId: req.user.id
            }
        });

        await prisma.auditLog.create({
            data: { actorId: req.user.id, actorRole: req.user.role, action: 'CREATE', entityType: 'User', entityId: user.id, description: `PM invited ${role} ${name}` }
        });

        res.json({ success: true, setupLink: `/setup-account?token=${inviteToken}` });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.delete('/pm/staff', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        await prisma.user.update({ where: { id: req.query.id as string }, data: { isActive: false } });
        res.json({ success: true });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/pm/communities', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        res.json(await prisma.community.findMany({ include: { programManager: true } }));
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.post('/pm/communities', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        res.json(await prisma.community.create({ data: { name: req.body.name, programManagerId: req.user.id } }));
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.delete('/pm/communities', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        await prisma.community.delete({ where: { id: req.query.id as string } });
        res.json({ success: true });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/pm/reports', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const reports = await prisma.weeklyReport.findMany({
            where: { 
                student: { studentProfile: { programManagerId: req.user.id } },
                status: { in: ['SUBMITTED', 'REVIEWED'] }
            },
            include: { student: true, cycle: true, classRatings: true },
            orderBy: { submittedAt: 'desc' }
        });
        res.json(reports);
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/pm/analytics', authMiddleware, roleMiddleware(['PROGRAM_MANAGER']), async (req: any, res: any) => {
    try {
        const pmId = req.user.id;
        const totalStudents = await prisma.user.count({ where: { role: 'STUDENT', isActive: true, studentProfile: { programManagerId: pmId } } });
        
        let cycle = await prisma.reportCycle.findFirst({ where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' } });
        let submissionRate = 0;
        let activeAlerts = 0;

        if (cycle) {
            const submittedCount = await prisma.weeklyReport.count({ 
                where: { cycleId: cycle.id, student: { studentProfile: { programManagerId: pmId } } } 
            });
            if (totalStudents > 0) submissionRate = Math.round((submittedCount / totalStudents) * 100);
        }

        activeAlerts = await prisma.alert.count({ 
            where: { resolved: false, student: { studentProfile: { programManagerId: pmId } } } 
        });

        // Submission trend (last 7 days, for PM's students)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const trend = await prisma.weeklyReport.groupBy({
            by: ['createdAt'],
            _count: { id: true },
            where: { createdAt: { gte: sevenDaysAgo }, student: { studentProfile: { programManagerId: pmId } } },
            orderBy: { createdAt: 'asc' }
        });
        const submissionTrend = trend.map(t => ({ date: t.createdAt.toISOString().split('T')[0], count: t._count.id }));

        // Alert distributions for PM
        const typeGroups = await prisma.alert.groupBy({ by: ['type'], _count: { id: true }, where: { resolved: false, student: { studentProfile: { programManagerId: pmId } } } });
        const alertDistribution = typeGroups.map(g => ({ type: g.type, count: g._count.id }));
        
        const severityGroups = await prisma.alert.groupBy({ by: ['severity'], _count: { id: true }, where: { resolved: false, student: { studentProfile: { programManagerId: pmId } } } });
        const alertSeverityDistribution = severityGroups.map(g => ({ severity: g.severity, count: g._count.id }));

        // Performance trends (energy, mood, attendance, confidence) over last 5 cycles
        const recentCycles = await prisma.reportCycle.findMany({
            orderBy: { endDate: 'desc' },
            take: 5
        });
        const cycleIds = recentCycles.map(c => c.id).reverse(); // Oldest first
        const performanceTrends = [];
        for (const cid of cycleIds) {
            const reports = await prisma.weeklyReport.findMany({
                where: { cycleId: cid, status: { in: ['SUBMITTED', 'REVIEWED'] }, student: { studentProfile: { programManagerId: pmId } } },
                select: { energy: true, mood: true, attendance: true, confidence: true }
            });
            const count = reports.length;
            const cycleData = recentCycles.find(c => c.id === cid);
            performanceTrends.push({
                cycleName: cycleData?.name || 'Unknown',
                energy: count ? reports.reduce((sum, r) => sum + (r.energy || 3), 0) / count : 0,
                mood: count ? reports.reduce((sum, r) => sum + (r.mood || 3), 0) / count : 0,
                attendance: count ? reports.reduce((sum, r) => sum + (r.attendance || 3), 0) / count : 0,
                confidence: count ? reports.reduce((sum, r) => sum + (r.confidence || 3), 0) / count : 0,
            });
        }

        // Heat map data for class engagement
        const allRatings = await prisma.classRating.findMany({
            where: { report: { student: { studentProfile: { programManagerId: pmId } } } },
            include: { classModel: { select: { name: true } } }
        });
        const classScores: Record<string, { totalScore: number, count: number }> = {};
        allRatings.forEach(r => {
            const className = r.classModel?.name;
            if (!className) return;
            const score = r.rating === 'EXCEEDING' ? 4 : r.rating === 'MEETING' ? 3 : r.rating === 'APPROACHING' ? 2 : 1;
            if (!classScores[className]) classScores[className] = { totalScore: 0, count: 0 };
            classScores[className].totalScore += score;
            classScores[className].count += 1;
        });
        const heatMapData = Object.entries(classScores).map(([name, data]) => ({
            className: name,
            score: Number((data.totalScore / data.count).toFixed(2))
        })).sort((a, b) => b.score - a.score);

        const performance = {
            EXCEEDING: allRatings.filter(r => r.rating === 'EXCEEDING').length,
            MEETING: allRatings.filter(r => r.rating === 'MEETING').length,
            APPROACHING: allRatings.filter(r => r.rating === 'APPROACHING').length,
            BEGINNING: allRatings.filter(r => r.rating === 'BEGINNING').length,
        };

        res.json({ 
            totalStudents, 
            submissionRate, 
            activeAlerts, 
            alertDistribution,
            alertSeverityDistribution,
            classPerformance: { overall: performance, byPathway: [] },
            submissionTrend,
            performanceTrends,
            heatMapData
        }); 
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});

router.post('/reports/:id/feedback', authMiddleware, roleMiddleware(['ADMIN', 'PROGRAM_MANAGER', 'COACH']), async (req: any, res: any) => {
    try {
        const { text } = req.body;
        const report = await prisma.weeklyReport.findUnique({
            where: { id: req.params.id },
            include: { student: { include: { studentProfile: true } } }
        });
        if (!report) return res.status(404).json({ error: 'Report not found' });

        const reqUser = req.user;
        let authorized = false;
        if (reqUser.role === 'ADMIN') authorized = true;
        else if (reqUser.role === 'COACH' && report.student.studentProfile?.coachId === reqUser.id) authorized = true;
        else if (reqUser.role === 'PROGRAM_MANAGER' && report.student.studentProfile?.programManagerId === reqUser.id) authorized = true;

        if (!authorized) return res.status(403).json({ error: 'Unauthorized to give feedback on this report' });

        const feedback = await prisma.coachFeedback.create({
            data: {
                reportId: req.params.id,
                coachId: req.user.id,
                feedback: text
            }
        });
        res.json({ success: true, text, feedback });
    } catch(e) { res.status(500).json({ error: 'Server error' }); }
});


router.post('/admin/chat', authMiddleware, roleMiddleware(['ADMIN']), async (req: any, res: any) => {
    try {
        const { messages, useGroq } = req.body;
        const responseMessage = await processAiChat(messages, req.user);
        res.json({ message: responseMessage });
    } catch (e: any) {
        res.status(500).json({ error: 'Server error' });
    }
});

router.post('/admin/chat/apply', authMiddleware, roleMiddleware(['ADMIN']), async (req: any, res: any) => {
    try {
        const { filepath, content } = req.body;
        const fs = await import('fs');
        const path = await import('path');
        const absolutePath = path.resolve(process.cwd(), filepath);
        if (!absolutePath.startsWith(process.cwd())) {
            return res.status(403).json({ error: 'Invalid path' });
        }
        fs.writeFileSync(absolutePath, content);
        res.json({ success: true });
    } catch (e: any) {
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
