import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { QuoteItem } from '../types.ts';
import { formatDateTimePt } from './api.ts';

export function exportQuotesToExcel(quotes: QuoteItem[], companyName: string): void {
  const rows = quotes.map((q) => ({
    Ref: `#${q.id}`,
    Cliente: q.full_name,
    Empresa: q.company_name || 'Particular',
    Telefone: q.phone,
    Email: q.email || '—',
    Servico: q.service_name,
    Localizacao: q.location || '—',
    Estado: q.status,
    Descricao: q.description || '—',
    Data: formatDateTimePt(q.created_at),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Orcamentos');
  XLSX.writeFile(
    workbook,
    `${companyName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-orcamentos.xlsx`
  );
}

export function exportQuotesToPdf(quotes: QuoteItem[], companyName: string): void {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(14);
  doc.text(`${companyName} — Relatório de Pedidos de Orçamento`, 14, 16);
  doc.setFontSize(9);
  doc.text(`Emitido em ${new Date().toLocaleString('pt-PT')}`, 14, 22);

  autoTable(doc, {
    startY: 28,
    head: [['Ref', 'Cliente', 'Empresa', 'Telefone', 'Serviço', 'Localização', 'Estado', 'Data']],
    body: quotes.map((q) => [
      `#${q.id}`,
      q.full_name,
      q.company_name || '—',
      q.phone,
      q.service_name,
      q.location || '—',
      q.status,
      formatDateTimePt(q.created_at),
    ]),
    styles: { fontSize: 8 },
    headStyles: { fillColor: [11, 31, 58] },
  });

  doc.save('solomart-orcamentos.pdf');
}

export interface ReportExportPayload {
  companyName: string;
  summary: {
    clientsTotal: number;
    quotesApprovedTotal: number;
    projectsCompleted: number;
    projectsInProgress: number;
  };
  quotesByMonth: Array<{ month: string; total: number; approved: number; completed: number }>;
  topServices: Array<{ service_name: string; total: number; approved: number }>;
  activities: Array<{ user_name: string; action: string; module: string; created_at: string }>;
}

export function exportFullReportToExcel(data: ReportExportPayload): void {
  const workbook = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet([
    { Indicador: 'Total de Clientes Registados', Valor: data.summary.clientsTotal },
    { Indicador: 'Orçamentos Aprovados', Valor: data.summary.quotesApprovedTotal },
    { Indicador: 'Projetos em Andamento', Valor: data.summary.projectsInProgress },
    { Indicador: 'Projetos Concluídos', Valor: data.summary.projectsCompleted },
  ]);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Resumo');

  const monthSheet = XLSX.utils.json_to_sheet(
    data.quotesByMonth.map((m) => ({
      Mes: m.month,
      Total_Pedidos: m.total,
      Aprovados: m.approved,
      Concluidos: m.completed,
    }))
  );
  XLSX.utils.book_append_sheet(workbook, monthSheet, 'PedidosPorMes');

  const servicesSheet = XLSX.utils.json_to_sheet(
    data.topServices.map((s) => ({
      Servico: s.service_name,
      Pedidos: s.total,
      Aprovados: s.approved,
    }))
  );
  XLSX.utils.book_append_sheet(workbook, servicesSheet, 'ServicosMaisSolicitados');

  const actSheet = XLSX.utils.json_to_sheet(
    data.activities.map((a) => ({
      Utilizador: a.user_name,
      Acao: a.action,
      Modulo: a.module,
      Data: formatDateTimePt(a.created_at),
    }))
  );
  XLSX.utils.book_append_sheet(workbook, actSheet, 'Atividades');

  XLSX.writeFile(workbook, 'solomart-relatorio-geral.xlsx');
}

export function exportFullReportToPdf(data: ReportExportPayload): void {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.text(data.companyName, 14, 16);
  doc.setFontSize(11);
  doc.text('Relatório Executivo de Gestão Operacional', 14, 23);
  doc.setFontSize(9);
  doc.text(`Gerado em ${new Date().toLocaleString('pt-PT')}`, 14, 29);

  autoTable(doc, {
    startY: 35,
    head: [['Indicador Empresarial', 'Registo Atual']],
    body: [
      ['Clientes Registados', String(data.summary.clientsTotal)],
      ['Orçamentos Aprovados', String(data.summary.quotesApprovedTotal)],
      ['Projetos em Andamento', String(data.summary.projectsInProgress)],
      ['Projetos Concluídos', String(data.summary.projectsCompleted)],
    ],
    headStyles: { fillColor: [11, 31, 58] },
  });

  const afterSummaryY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 75) + 10;

  autoTable(doc, {
    startY: afterSummaryY,
    head: [['Serviço Solicitado', 'Total Pedidos', 'Aprovados']],
    body:
      data.topServices.length > 0
        ? data.topServices.map((s) => [s.service_name, String(s.total), String(s.approved)])
        : [['Sem pedidos registados', '0', '0']],
    headStyles: { fillColor: [234, 88, 12] },
  });

  const afterServicesY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120) + 10;

  autoTable(doc, {
    startY: afterServicesY,
    head: [['Mês', 'Pedidos', 'Aprovados', 'Concluídos']],
    body:
      data.quotesByMonth.length > 0
        ? data.quotesByMonth.map((m) => [
            m.month,
            String(m.total),
            String(m.approved),
            String(m.completed),
          ])
        : [['Sem histórico mensal', '0', '0', '0']],
    headStyles: { fillColor: [11, 31, 58] },
  });

  doc.save('solomart-relatorio-geral.pdf');
}
