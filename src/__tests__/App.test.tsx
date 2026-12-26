import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';

describe('SuperAI 电子书工坊 UI', () => {
  it('renders clean empty state initially without pre-populated fake books', () => {
    render(<App />);
    expect(screen.getByText('SuperAI 电子书工坊')).toBeInTheDocument();
    expect(screen.getByText('载入示例电子书')).toBeInTheDocument();
    expect(screen.getByText('选择本地文件')).toBeInTheDocument();
    // Should not show reader toolbar before user loads a book
    expect(screen.queryByText('沉浸阅读')).not.toBeInTheDocument();
  });

  it('loads sample ebook on click, switches paper/layout/views, and searches', () => {
    render(<App />);
    fireEvent.click(screen.getByText('载入示例电子书'));

    expect(screen.getByText('沉浸阅读')).toBeInTheDocument();
    expect(screen.getByText('精修编辑')).toBeInTheDocument();
    expect(screen.getByText('书籍信息')).toBeInTheDocument();

    // Switch to warm paper and double column
    fireEvent.click(screen.getByText('护眼米黄'));
    fireEvent.click(screen.getByText('双栏'));
    expect(screen.getByText(/本章第 1/)).toBeInTheDocument();

    // Switch to search tab and search keyword
    fireEvent.click(screen.getByText('检索'));
    const searchInput = screen.getByLabelText('全书关键词检索');
    fireEvent.change(searchInput, { target: { value: '排版' } });
    expect(screen.getByText(/个章节中找到匹配/)).toBeInTheDocument();

    // Switch to editor view and refine chapter
    fireEvent.click(screen.getByText('精修编辑'));
    expect(screen.getByText('智能排版整理')).toBeInTheDocument();

    // Switch to metadata view
    fireEvent.click(screen.getByText('书籍信息'));
    expect(screen.getByLabelText('书名')).toHaveValue('数字阅读与中文排版指南');
  });

  it('opens settings modal with empty masked credentials and closes on Escape', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('打开设置'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    const modelKeyInput = screen.getByLabelText('模型访问密钥') as HTMLInputElement;
    const ttsKeyInput = screen.getByLabelText('语音朗读密钥') as HTMLInputElement;
    const ocrKeyInput = screen.getByLabelText('图像文字识别密钥') as HTMLInputElement;

    expect(modelKeyInput.type).toBe('password');
    expect(modelKeyInput.value).toBe('');
    expect(ttsKeyInput.type).toBe('password');
    expect(ttsKeyInput.value).toBe('');
    expect(ocrKeyInput.type).toBe('password');
    expect(ocrKeyInput.value).toBe('');

    // Verify safe placeholder URLs only
    const serviceUrlInput = screen.getByLabelText('本地服务地址') as HTMLInputElement;
    const modelUrlInput = screen.getByLabelText('模型服务地址') as HTMLInputElement;
    expect(serviceUrlInput.placeholder).toBe('http://127.0.0.1:11434/v1');
    expect(modelUrlInput.placeholder).toBe('https://api.example.com/v1');

    // Escape closes modal
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
