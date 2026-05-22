import React from 'react';
import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType, AlignmentType } from 'docx';
import { renderToStream } from '@react-pdf/renderer';
import { Document as PdfDocument, Page as PdfPage, Text as PdfText, View as PdfView, StyleSheet, Image as PdfImage } from '@react-pdf/renderer';

export async function generateDocx(report: any, polished?: any): Promise<Buffer> {
    const student = report.student || {};
    const profile = student.studentProfile || {};
    const dateStr = new Date(report.submittedAt || new Date()).toLocaleDateString();
    
    // Fallbacks
    const cohortName = profile.cohort || profile.pathway?.name || 'Your Cohort Name';
    const advisor1 = profile.coach?.name || '[Advisor Name 1]';
    const advisor2 = profile.programManager?.name || '[Advisor Name 2]';
    
    const doc = new Document({
        sections: [
            {
                properties: {},
                children: [
                    new Paragraph({
                        text: "Weekly Status Report",
                        heading: HeadingLevel.HEADING_1,
                        alignment: AlignmentType.CENTER,
                    }),
                    new Paragraph({
                        text: `Year Up United | ${cohortName} | ${dateStr}`,
                        alignment: AlignmentType.CENTER,
                    }),
                    new Paragraph({ text: "" }),
                    
                    new Paragraph({ text: "GREETING", heading: HeadingLevel.HEADING_2 }),
                    ...(polished ? polished.greeting.split('\n').filter((x: string) => x.trim().length > 0).map((p: string) => new Paragraph({ text: p })) : [
                        new Paragraph({
                            children: [
                                new TextRun({ text: `Good afternoon, ${advisor1} and ${advisor2},` }),
                            ],
                        }),
                        new Paragraph({
                            text: `I hope you both are having a wonderful Friday! ${report.academicProgress || ''}`
                        }),
                        new Paragraph({
                            text: `I am eager to chat with you about ${report.weeklyTopic || 'my progress'}.`
                        })
                    ]),
                    new Paragraph({ text: "" }),
                    
                    new Paragraph({ text: "HIGHLIGHTS", heading: HeadingLevel.HEADING_2 }),
                    ...(polished ? polished.highlights.map((h: string) => new Paragraph({ text: `• ${h}`, indent: { left: 720 } })) : (report.highlights ? report.highlights.split('\n').map((h: string) => new Paragraph({ text: `• ${h.replace(/^[•\-\*]\s*/, '')}`, indent: { left: 720 } })) : [
                        new Paragraph({ text: "• No highlights provided.", indent: { left: 720 } })
                    ])),
                    new Paragraph({ text: "" }),

                    new Paragraph({ text: "CHART OF GRADES", heading: HeadingLevel.HEADING_2 }),
                    new Paragraph({ text: `As of: ${dateStr}` }),
                    
                    // Grades table
                    new Table({
                        width: { size: 100, type: WidthType.PERCENTAGE },
                        rows: [
                            new TableRow({
                                children: [
                                    new TableCell({
                                        children: [new Paragraph({ children: [new TextRun({ text: "Course", bold: true })], alignment: AlignmentType.CENTER })],
                                    }),
                                    new TableCell({
                                        children: [new Paragraph({ children: [new TextRun({ text: "Rating", bold: true })], alignment: AlignmentType.CENTER })],
                                    }),
                                ]
                            }),
                            ...(report.classRatings || []).map((cr: any) => 
                                new TableRow({
                                    children: [
                                        new TableCell({ children: [new Paragraph(cr.classModel?.name || 'Class')] }),
                                        new TableCell({ children: [new Paragraph({ text: cr.rating || 'N/A', alignment: AlignmentType.CENTER })] })
                                    ]
                                })
                            )
                        ]
                    }),
                    new Paragraph({ text: "" }),
                    new Paragraph({ text: "" }),

                    new Paragraph({ text: "UPCOMING EVENTS", heading: HeadingLevel.HEADING_2 }),
                    ...(polished ? polished.upcomingEvents.map((e: string) => new Paragraph({ text: `• ${e}`, indent: { left: 720 } })) : (report.goals ? report.goals.split('\n').map((g: string) => new Paragraph({ text: `• ${g.replace(/^[•\-\*]\s*/, '')}`, indent: { left: 720 } })) : [
                        new Paragraph({ text: "• No upcoming events/goals provided.", indent: { left: 720 } })
                    ])),
                    new Paragraph({ text: "" }),
                    
                    new Paragraph({ text: "IN CLOSING", heading: HeadingLevel.HEADING_2 }),
                    new Paragraph({ text: polished ? polished.reflection : (report.reflection || 'No reflection provided.') }),
                    new Paragraph({ text: "" }),

                    new Paragraph({ text: "YOUR YUU EMAIL SIGNATURE", heading: HeadingLevel.HEADING_2 }),
                    new Paragraph({
                        children: [
                            new TextRun({ text: "Name: ", bold: true }),
                            new TextRun(student.name || "[Your Full Name]"),
                            new TextRun({ text: "\nProgram: ", bold: true }),
                            new TextRun("Year Up United"),
                            new TextRun({ text: "\nCohort: ", bold: true }),
                            new TextRun(cohortName),
                            new TextRun({ text: "\nContact: ", bold: true }),
                            new TextRun(student.email || "[Your Email]"),
                        ]
                    }),
                    new Paragraph({ text: "" }),
                    new Paragraph({
                        text: "Remember to send your weekly status report every Friday. Keep it professional, thoughtful, and on time!",
                        alignment: AlignmentType.CENTER,
                    }),
                ],
            },
        ],
    });

    return await Packer.toBuffer(doc);
}

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', position: 'relative' },
  topBanner: { height: 15, backgroundColor: '#12869e', marginHorizontal: -40, marginTop: -40, marginBottom: 25 },
  title: { fontSize: 24, fontWeight: 'bold', textAlign: 'center', color: '#12869e', marginBottom: 5 },
  subtitle: { fontSize: 11, textAlign: 'center', color: '#6B7280', marginBottom: 20 },
  sectionTitle: { fontSize: 11, fontWeight: 'bold', color: '#12869e', marginTop: 15, marginBottom: 6, textTransform: 'uppercase', borderBottomWidth: 1.5, borderBottomColor: '#12869e', paddingBottom: 2 },
  text: { fontSize: 10, marginBottom: 6, lineHeight: 1.4, color: '#333333' },
  bold: { fontWeight: 'bold' },
  listItem: { fontSize: 10, marginBottom: 5, paddingLeft: 12, lineHeight: 1.4, color: '#333333' },
  table: { display: 'flex', flexDirection: 'column', width: '100%', borderStyle: 'solid', borderWidth: 1, borderColor: '#12869e', marginTop: 10, marginBottom: 15 },
  tableRow: { display: 'flex', flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#12869e' },
  tableHeader: { backgroundColor: '#12869e', color: '#ffffff', fontWeight: 'bold', fontSize: 10, padding: 5, flex: 1, textAlign: 'center' },
  tableCol: { flex: 1, padding: 6, borderRightWidth: 1, borderRightColor: '#12869e' },
  tableCell: { fontSize: 10, textAlign: 'center', color: '#111111' },
  tableCellLeft: { fontSize: 10, textAlign: 'left', color: '#111111', fontWeight: 'bold' },
  footerNote: { fontSize: 8, color: '#9CA3AF', textAlign: 'center', marginTop: 30, fontStyle: 'italic', borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 }
});

export const ReportPdf = ({ report, polished }: { report: any; polished?: any }) => {
    const student = report.student || {};
    const profile = student.studentProfile || {};
    const dateStr = new Date(report.submittedAt || new Date()).toLocaleDateString();
    
    // Fallbacks
    const cohortName = profile.cohort || profile.pathway?.name || 'Your Cohort Name';
    const advisor1 = profile.coach?.name || '[Advisor Name 1]';
    const advisor2 = profile.programManager?.name || '[Advisor Name 2]';

    return (
        <PdfDocument>
            <PdfPage size="A4" style={styles.page}>
                {/* Visual Top Banner */}
                <PdfView style={styles.topBanner} />

                {/* Main Header */}
                <PdfText style={styles.title}>Weekly Status Report</PdfText>
                <PdfText style={styles.subtitle}>Year Up United | {cohortName} | {dateStr}</PdfText>

                {/* Greeting section */}
                <PdfText style={styles.sectionTitle}>GREETING</PdfText>
                {polished ? (
                    polished.greeting.split('\n').filter((x: string) => x.trim().length > 0).map((p: string, idx: number) => (
                        <PdfText key={idx} style={styles.text}>{p}</PdfText>
                    ))
                ) : (
                    <>
                        <PdfText style={styles.text}>Good afternoon, {advisor1} and {advisor2},</PdfText>
                        <PdfText style={styles.text}>I hope you both are having a wonderful Friday! {report.academicProgress}</PdfText>
                        <PdfText style={styles.text}>I am eager to chat with you about {report.weeklyTopic || 'my progress'}.</PdfText>
                    </>
                )}

                {/* Highlights Section */}
                <PdfText style={styles.sectionTitle}>HIGHLIGHTS</PdfText>
                {polished ? (
                    polished.highlights.map((h: string, i: number) => (
                        <PdfText key={i} style={styles.listItem}>• {h}</PdfText>
                    ))
                ) : report.highlights ? (
                    report.highlights.split('\n').map((h: string, i: number) => (
                        <PdfText key={i} style={styles.listItem}>• {h.replace(/^[•\-\*]\s*/, '')}</PdfText>
                    ))
                ) : (
                    <PdfText style={styles.listItem}>• No highlights provided.</PdfText>
                )}

                {/* Chart of Grades */}
                <PdfText style={styles.sectionTitle}>CHART OF GRADES</PdfText>
                <PdfText style={[styles.text, styles.bold]}>As of: {dateStr}</PdfText>
                
                <PdfView style={styles.table}>
                    <PdfView style={styles.tableRow}>
                        <PdfView style={[styles.tableCol, { backgroundColor: '#12869e' }]}><PdfText style={styles.tableHeader}>Course</PdfText></PdfView>
                        <PdfView style={[styles.tableCol, { backgroundColor: '#12869e', borderRightWidth: 0 }]}><PdfText style={styles.tableHeader}>Rating</PdfText></PdfView>
                    </PdfView>
                    {(report.classRatings || []).map((cr: any, i: number) => (
                        <PdfView key={i} style={[styles.tableRow, i === (report.classRatings || []).length - 1 ? { borderBottomWidth: 0 } : {}]}>
                            <PdfView style={styles.tableCol}>
                                <PdfText style={styles.tableCellLeft}>{cr.classModel?.name}</PdfText>
                            </PdfView>
                            <PdfView style={[styles.tableCol, { borderRightWidth: 0 }]}>
                                <PdfText style={styles.tableCell}>{cr.rating}</PdfText>
                            </PdfView>
                        </PdfView>
                    ))}
                    {(!report.classRatings || report.classRatings.length === 0) && (
                        <PdfView style={styles.tableRow}>
                            <PdfView style={styles.tableCol}>
                                <PdfText style={styles.tableCellLeft}>No classes recorded</PdfText>
                            </PdfView>
                            <PdfView style={[styles.tableCol, { borderRightWidth: 0 }]}>
                                <PdfText style={styles.tableCell}>-</PdfText>
                            </PdfView>
                        </PdfView>
                    )}
                </PdfView>

                {/* Upcoming Events */}
                <PdfText style={styles.sectionTitle}>UPCOMING EVENTS</PdfText>
                {polished ? (
                    polished.upcomingEvents.map((e: string, i: number) => (
                        <PdfText key={i} style={styles.listItem}>• {e}</PdfText>
                    ))
                ) : report.goals ? (
                    report.goals.split('\n').map((g: string, i: number) => (
                        <PdfText key={i} style={styles.listItem}>• {g.replace(/^[•\-\*]\s*/, '')}</PdfText>
                    ))
                ) : (
                    <PdfText style={styles.listItem}>• No upcoming events/goals provided.</PdfText>
                )}

                {/* In Closing */}
                <PdfText style={styles.sectionTitle}>IN CLOSING</PdfText>
                <PdfText style={styles.text}>
                    {polished ? polished.reflection : (report.reflection || 'No reflection provided.')}
                </PdfText>

                {/* Signature */}
                <PdfText style={styles.sectionTitle}>YOUR YUU EMAIL SIGNATURE</PdfText>
                <PdfText style={styles.text}><PdfText style={styles.bold}>Name: </PdfText>{student.name || '[Your Full Name]'}</PdfText>
                <PdfText style={styles.text}><PdfText style={styles.bold}>Program: </PdfText>Year Up United</PdfText>
                <PdfText style={styles.text}><PdfText style={styles.bold}>Cohort: </PdfText>{cohortName}</PdfText>
                <PdfText style={styles.text}><PdfText style={styles.bold}>Contact: </PdfText>{student.email || '[Your Email]'}</PdfText>

                {report.studentSignature && (
                    <PdfView style={{ marginTop: 15 }}>
                        <PdfText style={[styles.text, styles.bold]}>Digital Signature:</PdfText>
                        <PdfImage src={report.studentSignature} style={{ width: 150, height: 50, marginTop: 5 }} />
                    </PdfView>
                )}

                {/* Standard Friday footer slogan */}
                <PdfText style={styles.footerNote}>
                    Remember to send your weekly status report every Friday. Keep it professional, thoughtful, and on time!
                </PdfText>
            </PdfPage>
        </PdfDocument>
    );
};

export async function generatePdf(report: any, polished?: any) {
  return await renderToStream(<ReportPdf report={report} polished={polished} />);
}

